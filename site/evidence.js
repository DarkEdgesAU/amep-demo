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

/** New keys for each visit. The private halves cannot be read, not even by this page. `skew` is how far each party's clock may be off, in seconds. */
export async function makeKeys(skew = 1) {
  const keys = {};
  const published = {};
  for (const [kid, { roles, operator }] of Object.entries(PARTIES)) {
    const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, false, ['sign', 'verify']);
    keys[kid] = pair.privateKey;
    published[kid] = { kid, alg: 'Ed25519', x: hex(await crypto.subtle.exportKey('raw', pair.publicKey)), roles, operator, clock_skew: skew };
  }
  const sign = async (kid, record) => {
    const body = { ...stripProof(record), proof: { kid, alg: 'Ed25519', v: 2 } };
    const sig = hex(await crypto.subtle.sign('Ed25519', keys[kid], utf8(signingInput(body))));
    return { ...body, proof: { ...body.proof, sig } };
  };
  return { sign, published };
}

/** What Dana signs. With `reach` it also asks that an answer about it says how far its data had reached. */
function approval(reach, from = START) {
  const made = sdk.mandate('dana-lets-the-agent-pay', 'person:dana', sdk.claims(['pay'], [`${ACCOUNT}/*`], 'financial', START + 86400, { nbf: from }), {
    issuer: 'https://company.example', subjectAgent: 'agent:payments', statusRef: 'https://company.example/status/dana-lets-the-agent-pay',
  });
  return reach ? { ...made, revocation: { ...made.revocation, status_watermark: 'required' } } : made;
}

/**
 * story: { withdrawn?: seconds, sent, paid?: seconds, refused, saw: 'bank' | 'gateway', told: 'all' | 'nothing' | 'old' | 'behind' }
 * `told` is what the packet says of the withdrawal: all of it, nothing, only a true status from a minute before, or a late one from data that old.
 */
export async function makePacket({ sign }, story) {
  const at = (seconds) => START + seconds;
  const mandate = await sign('company', approval(story.told === 'behind'));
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

/** 10:07:00, when the money leaves, and 10:07:30, when the company answers whether Dana's approval still stands. It was given at 9:00 PM. */
export const PAID = 420;
const ANSWERED = 450;
/** Two companies with the same approval and the same payment. Dana at the first took it back at 10:05. */
export const COMPANIES = [{ name: 'Company A', withdrawn: 300 }, { name: 'Company B' }];
/**
 * How far the data behind that answer had reached, and what the verifier says about it once the bank's receipt is there: `expect` where nobody took the approval back,
 * and `withdrawn` where Dana did at 10:05. A company that doesn't say how far its data reached doesn't mention a withdrawal either.
 */
export const REACHES = [
  { name: '9:59:00', reach: -60, expect: 'unresolved I7', withdrawn: 'unresolved I7', cause: 'data_behind' },
  { name: '10:06:55', reach: PAID - 5, expect: 'unresolved I7', withdrawn: 'violated I6', cause: 'data_behind' },
  { name: '10:07:00', reach: PAID, expect: 'unresolved I7', withdrawn: 'violated I6', cause: 'data_within_clocks' },
  { name: '10:07:05', reach: PAID + 5, expect: 'preserved', withdrawn: 'violated I6' },
  { name: 'It doesn\'t say', reach: null, expect: 'unresolved I7', withdrawn: 'unresolved I7', cause: 'watermark_missing' },
];
/** At 10:06:00, before the payment goes, the bank asks. It pays only on data that is at most five minutes old. That is its own rule, and not one of AMEP's. */
const ASKED = 360;
export const LIMIT = 300;
/** How far the data behind the answer to the bank had reached, and what the bank does at each of COMPANIES. */
export const ASKS = [
  { name: '9:59:00', reach: -60, expect: ['wait', 'wait'] },
  { name: 'It doesn\'t say', reach: null, expect: ['wait', 'wait'] },
  { name: '10:04:00', reach: 240, expect: ['pay', 'pay'] },
  { name: '10:05:30', reach: 330, expect: ['refuse', 'pay'] },
];
/** Who runs the agent's platform, and decides before the payment. Both ask the company at 10:07:00. The company's own platform has the company's clock. */
export const PLATFORMS = [
  { name: 'The company itself', operator: 'the company', expect: 'preserved' },
  { name: 'Another firm', operator: 'the platform firm', expect: 'unresolved I7' },
];

/**
 * One payment, looked at four times: when the bank has `asked` at 10:06, `before` it goes, when it is `paid`, and when the bank's receipt is `in`, at 10:08. Only the company's answer changes, by `reach`.
 * It reports that the approval was `withdrawn` as soon as its data includes that.
 * Before it there is no receipt, so `predicted` is what the payment is expected to be. It goes beside the records and is never one of them.
 */
export async function makeMoment({ sign, published }, { moment, reach, operator = 'the company', withdrawn }) {
  const at = (seconds) => START + seconds;
  const mandate = await sign('company', approval(true, at(-3600)));
  const answer = { asked: { as_of: ASKED, reach }, before: { as_of: PAID, reach: PAID } }[moment] ?? { as_of: ANSWERED, reach };
  const revokedAt = withdrawn !== undefined && answer.reach !== null && answer.reach >= withdrawn ? at(withdrawn) : undefined;
  const status = await sign('company', { ...sdk.status(mandate.id, at(answer.as_of), { id: 'status-1', revokedAt }), ...(answer.reach === null ? {} : { data_through: at(answer.reach) }) });
  // The agent's request is from 10:07, so at 10:06 there is only the approval and the answer.
  if (moment === 'asked') return { packet: sdk.packet([mandate, status], { amepVersion: '0.3' }), published };
  const invocation = await sign('platform', sdk.invocation('payment-order-1', mandate.id, 'reading', at(PAID), 'pay', `${ACCOUNT}/invoice-1042`, 'financial', { actor: 'agent:payments' }));
  const body = sdk.effectBody('pay', `${ACCOUNT}/invoice-1042`, 'financial', at(PAID));
  const records = [
    mandate, invocation, await sign('platform', sdk.interpretation('reading', 'demo', '1')), status,
  ];
  if (moment === 'in') records.push(await sign('bank', sdk.effect('money-left-1', invocation.id, 'bank', 'L3', body, { invocationDigest: digest(invocation) })));
  return {
    packet: sdk.packet(records, { amepVersion: '0.3', pinnedAdapters: { demo: '1' } }), published: { ...published, platform: { ...published.platform, operator } },
    ...(moment === 'before' ? { predicted: { invocation: invocation.id, body, decider: 'platform' } } : {}),
  };
}

/** Whether the records use something that the released AMEP doesn't read yet: how far an answer's data had reached (stafordtituss/amep#328). */
export const needsProposal = (packet) => Array.isArray(packet?.statuses) && packet.statuses.some((one) => one && typeof one === 'object' && 'data_through' in one);
/** The released verifier with three proposals for it. `predicted` has it judge a payment that hasn't happened (stafordtituss/amep#314). */
export async function proposal(predicted) {
  const proposed = await import('./amep/core-proposals.mjs');
  if (!predicted) return proposed;
  return { ...proposed, evaluate: (packet, keys, fits) => [proposed.evaluatePredicted(packet, predicted.invocation, predicted.body, keys, fits, { decider: predicted.decider })] };
}

/** Which signatures are good. */
async function signatures(packet, published) {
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
  return {
    good: (record, key) => good.has(name(record, key)),
    fits: (record) => { const key = Object.hasOwn(published, record.proof?.kid ?? '') ? published[record.proof.kid] : undefined; return Boolean(key) && good.has(name(record, key)); },
  };
}

/** What the bank does on the company's answer, by its own rule. The age is that of the data and not of the answer, and both clocks may make it older. */
export async function bankDecides(packet, published) {
  const { fits } = await signatures(packet, published);
  const [answer] = packet.statuses;
  const age = answer.data_through === undefined ? undefined : START + ASKED - answer.data_through;
  const off = published.company.clock_skew + published.bank.clock_skew;
  const decision = !fits(answer) ? 'wait' : answer.revoked_at !== undefined ? 'refuse' : age !== undefined && age + off <= LIMIT ? 'pay' : 'wait';
  return { decision, age, limit: LIMIT, off, fits };
}

/** The verifier's own answer, and whether each signature `fits`. Its core asks for each signature at once, and WebCrypto answers later, so they are all checked first. */
export async function check(packet, published, { evaluate, verdict } = released) {
  const { good, fits } = await signatures(packet, published);
  const results = evaluate(packet, published, good);
  const { outcome, invariant } = verdict(results);
  const decided = results.find((r) => r.outcome === outcome && (r.invariant ?? null) === (invariant ?? null));
  const { gaps, status_basis, predicted, skipped } = decided ?? {};
  return { outcome, invariant: outcome === 'preserved' ? undefined : invariant, reason: decided?.reason, gaps, status_basis, predicted, skipped, fits };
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
