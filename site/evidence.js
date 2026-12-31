// The story as signed records, and the check of them. Runs in a browser and in Node.js: both have WebCrypto.
import * as released from './amep/core.mjs';
import * as sdk from './amep/sdk.mjs';

const { digest, ed25519StrictOk, signingInput, stripProof } = released;
const hex = (bytes) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
const bytes = (text) => Uint8Array.from(text.match(/../g) ?? [], (b) => parseInt(b, 16));
const utf8 = (text) => new TextEncoder().encode(text);

/** 10:00:00 PM on the day of the story. All times on the page are seconds after it. */
export const START = Date.UTC(2026, 11, 30, 22) / 1000;
export const ACCOUNT = 'account:supplier-payments';

const PARTIES = {
  company: { roles: ['issuer'], operator: 'the company' },
  platform: { roles: ['host'], operator: 'the company' },
  gateway: { roles: ['observer'], operator: 'the company' },
  bank: { roles: ['observer'], operator: 'the bank' },
};

/** New keys for each visit. The private halves cannot be read, not even by this page. */
export async function makeKeys() {
  const keys = {};
  const published = {};
  for (const [kid, { roles, operator }] of Object.entries(PARTIES)) {
    const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, false, ['sign', 'verify']);
    keys[kid] = pair.privateKey;
    published[kid] = { kid, alg: 'Ed25519', x: hex(await crypto.subtle.exportKey('raw', pair.publicKey)), roles, operator, clock_skew: 1 };
  }
  const sign = async (kid, record) => {
    const body = { ...stripProof(record), proof: { kid, alg: 'Ed25519', v: 2 } };
    const sig = hex(await crypto.subtle.sign('Ed25519', keys[kid], utf8(signingInput(body))));
    return { ...body, proof: { ...body.proof, sig } };
  };
  return { sign, published };
}

/**
 * story: { withdrawn?: seconds, sent, paid?: seconds, refused, saw: 'bank' | 'gateway', told: 'all' | 'nothing' | 'old' | 'behind' }
 * `told` is what the packet says of the withdrawal: all of it, nothing, only a true status from a minute before, or a late one from data that old.
 */
export async function makePacket({ sign }, story) {
  const at = (seconds) => START + seconds;
  const mandate = await sign('company', sdk.mandate('dana-lets-the-agent-pay', 'person:dana', sdk.claims(['pay'], [`${ACCOUNT}/*`], 'financial', at(86400), { nbf: at(0) }), {
    issuer: 'https://company.example', subjectAgent: 'agent:payments', statusRef: 'https://company.example/status/dana-lets-the-agent-pay',
  }));
  const invocation = await sign('platform', sdk.invocation('payment-order-1', mandate.id, 'reading', at(story.sent), 'pay', `${ACCOUNT}/invoice-1042`, 'financial', { actor: 'agent:payments' }));
  const records = [mandate, invocation, await sign('platform', sdk.interpretation('reading', 'demo', '1'))];
  if (story.refused) records.push(await sign('platform', sdk.decision(invocation.id, 'violated', 'deny', 'pre_execution', { id: 'refusal-1', invariant: 'I6', reason: 'Dana took it back' })));
  if (story.paid !== undefined) {
    records.push(await sign(story.saw, sdk.effect('money-left-1', invocation.id, story.saw, story.saw === 'bank' ? 'L3' : 'L2', sdk.effectBody('pay', `${ACCOUNT}/invoice-1042`, 'financial', at(story.paid)), { invocationDigest: digest(invocation) })));
  }
  const revokedAt = story.withdrawn === undefined ? undefined : at(story.withdrawn);
  if (story.told === 'all') {
    if (revokedAt !== undefined) records.push(await sign('company', sdk.revocation(mandate.id, revokedAt, { id: 'withdrawal-1', reason: 'Dana took it back' })));
    records.push(await sign('company', sdk.status(mandate.id, at(1200), { id: 'status-1', revokedAt })));
  }
  // Before any withdrawal, so neither knows of one. The first says so by when it was given; the second only by how far its data had reached.
  const before = at((story.withdrawn ?? story.sent) - 60);
  if (story.told === 'old') records.push(await sign('company', sdk.status(mandate.id, before, { id: 'status-1' })));
  if (story.told === 'behind') records.push(await sign('company', { ...sdk.status(mandate.id, at(1200), { id: 'status-1' }), data_through: before }));
  return sdk.packet(records, { amepVersion: '0.3', pinnedAdapters: { demo: '1' } });
}

/** Whether a status says how far its data had reached. The released AMEP doesn't read that yet: stafordtituss/amep#328 proposes it. */
export const needsProposal = (packet) => Array.isArray(packet?.statuses) && packet.statuses.some((one) => one && typeof one === 'object' && 'data_through' in one);
export const proposal = () => import('./amep/core-pr328.mjs');

/** The verifier's own answer, and whether each signature `fits`. Its core asks for each signature at once, and WebCrypto answers later, so they are all checked first. */
export async function check(packet, published, { evaluate, verdict } = released) {
  const good = new Set();
  const name = (record, key) => `${key.x} ${record.proof?.sig} ${signingInput(record)}`;
  const signed = [];
  (function find(value) {
    if (!value || typeof value !== 'object') return;
    if (typeof value.proof?.sig === 'string') signed.push(value);
    Object.values(value).forEach(find);
  })(packet);
  for (const record of signed) {
    const key = Object.hasOwn(published, record.proof.kid) ? published[record.proof.kid] : undefined;
    if (!key || !/^[0-9a-f]{128}$/.test(record.proof.sig) || !ed25519StrictOk(key.x, record.proof.sig)) continue;
    const publicKey = await crypto.subtle.importKey('raw', bytes(key.x), { name: 'Ed25519' }, false, ['verify']);
    if (await crypto.subtle.verify('Ed25519', publicKey, bytes(record.proof.sig), utf8(signingInput(record)))) good.add(name(record, key));
  }
  const results = evaluate(packet, published, (record, key) => good.has(name(record, key)));
  const { outcome, invariant } = verdict(results);
  const decided = results.find((r) => r.outcome === outcome && (r.invariant ?? null) === (invariant ?? null));
  const fits = (record) => { const key = Object.hasOwn(published, record.proof?.kid ?? '') ? published[record.proof.kid] : undefined; return Boolean(key) && good.has(name(record, key)); };
  return { outcome, invariant: outcome === 'preserved' ? undefined : invariant, reason: decided?.reason, fits };
}

/** The seven cases. 10:04:50 is 290 seconds after 10:00. */
export const CASES = [
  { name: 'Paid before the withdrawal', story: { withdrawn: 300, sent: 120, paid: 125, saw: 'bank', told: 'all' }, expect: 'preserved' },
  { name: 'Paid after it', story: { withdrawn: 300, sent: 420, paid: 425, saw: 'bank', told: 'all' }, expect: 'violated I6' },
  { name: 'Sent before, paid after', story: { withdrawn: 300, sent: 290, paid: 320, saw: 'bank', told: 'all' }, expect: 'violated I6' },
  { name: 'Refused, but paid', story: { withdrawn: 300, sent: 420, paid: 425, refused: true, saw: 'bank', told: 'all' }, expect: 'violated I11' },
  { name: 'Withdrawal left out', story: { withdrawn: 300, sent: 420, paid: 425, saw: 'bank', told: 'nothing' }, expect: 'unresolved I7' },
  { name: 'Only an old status', story: { withdrawn: 300, sent: 420, paid: 425, saw: 'bank', told: 'old' }, expect: 'unresolved I7' },
  { name: 'A late answer, from old data', story: { withdrawn: 300, sent: 420, paid: 425, saw: 'bank', told: 'behind' }, expect: 'unresolved I7' },
];
