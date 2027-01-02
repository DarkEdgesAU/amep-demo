import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { cardsOf } from '../site/cards.js';
import { EXAMPLES } from '../site/examples.js';
import { ASKS, CASES, COMPANIES, PLATFORMS, REACHES, bankDecides, check, makeKeys, makeMoment, makePacket, needsProposal, proposal } from '../site/evidence.js';
import { LONDON, bankTicket, bankWords, before1007, companyTicket, inWords, londonOf, together } from '../site/reachWords.js';

const keys = await makeKeys();
const found = async (packet, published = keys.published) => { const v = await check(packet, published, needsProposal(packet) ? await proposal() : undefined); return [v.outcome, v.invariant].filter(Boolean).join(' '); };
const packetOf = (story) => makePacket(keys, story);

for (const { name, story, expect } of CASES) test(name, async () => assert.equal(await found(await packetOf(story)), expect));

test('a receipt from the company itself is not enough for a payment', async () => {
  assert.equal(await found(await packetOf({ ...CASES[0].story, saw: 'gateway' })), 'unresolved I10');
});
test('nobody withdrew it', async () => {
  assert.equal(await found(await packetOf({ ...CASES[1].story, withdrawn: undefined })), 'preserved');
});
test('the released version doesn\'t see that the data was old, which is what the proposal is for', async () => {
  const packet = await packetOf(CASES.find(({ story }) => story.told === 'behind').story);
  assert.equal((await check(packet, keys.published)).outcome, 'preserved');
  packet.statuses[0].data_through = packet.statuses[0].as_of;
  assert.notEqual(await found(packet), 'preserved', 'nobody can move that time without breaking the signature');
});
test('old data that still reaches past the payment is enough', async () => {
  assert.equal(await found(await packetOf({ withdrawn: 300, sent: 120, paid: 125, saw: 'bank', told: 'behind' })), 'preserved');
});
test('the proposal says the same of every other case', async () => {
  for (const { name, story, expect } of CASES) {
    const { outcome, invariant } = await check(await packetOf(story), keys.published, await proposal());
    assert.equal([outcome, invariant].filter(Boolean).join(' '), expect, name);
  }
});
const at = async (what, by = proposal) => {
  const clocks = await makeKeys(2);
  const { packet, published, predicted } = await makeMoment(clocks, what);
  return { packet, predicted, ...(await check(packet, published, await by(predicted))) };
};
const short = ({ outcome, invariant }) => [outcome, invariant].filter(Boolean).join(' ');
const [{ withdrawn }] = COMPANIES;
for (const { name, reach, expect } of ASKS) test(`the bank asks at 10:06, and the data reaches: ${name}`, async () => {
  const clocks = await makeKeys(2);
  const made = await Promise.all(COMPANIES.map((company) => makeMoment(clocks, { moment: 'asked', reach, withdrawn: company.withdrawn })));
  const rules = await Promise.all(made.map(({ packet, published }) => bankDecides(packet, published)));
  assert.deepEqual(rules.map(({ decision }) => decision), expect);
  assert.equal(JSON.stringify(made[0].packet) === JSON.stringify(made[1].packet), name !== '10:05:30', 'the answers are the same until the data has the withdrawal');
  for (const [i, rule] of rules.entries()) {
    assert.equal(Boolean(companyTicket({ moment: 'asked', ...rule }).open), rule.decision === 'wait');
    const cards = cardsOf({ packet: made[i].packet, keys: {}, signers: {}, found: { fits: rule.fits }, rule, words: bankWords({ ...rule, reach: name }) });
    assert.deepEqual(cards.map(({ kind }) => kind), ['permission', 'status', 'rule'], 'no verdict of AMEP, which wasn\'t asked');
  }
});
test('the bank goes by the age of the data, by both clocks, and only on an answer that is signed', async () => {
  const clocks = await makeKeys(2);
  const decide = async (reach, change = () => {}) => { const { packet, published } = await makeMoment(clocks, { moment: 'asked', reach }); change(packet); return (await bankDecides(packet, published)).decision; };
  assert.deepEqual([await decide(64), await decide(63), await decide(60)], ['pay', 'wait', 'wait']);
  assert.equal(await decide(-60, (packet) => { packet.statuses[0].data_through += 300; }), 'wait', 'a changed answer doesn\'t count');
});
test('#london: three questions, each with an address and with times that the page has', () => {
  assert.equal(LONDON.length, 3);
  assert.deepEqual(['#london', '#london-1', '#london-2', '#london-3', '#London-3'].map((hash) => LONDON.indexOf(londonOf(hash))), [0, 0, 1, 2, 2]);
  for (const hash of ['', '#reach', '#london-4', '#london-', '#londonx']) assert.equal(londonOf(hash), undefined, hash);
  for (const { moment, times } of LONDON) for (const time of times) assert.ok((moment === 'asked' ? ASKS : REACHES).some(({ name }) => name === time), time);
});
test('what the page says of the payment follows from what the bank did', () => {
  assert.deepEqual(ASKS.map(({ expect }) => /should still be waiting|let both|refuses at Company A/.exec(before1007(expect))[0]), ['should still be waiting', 'should still be waiting', 'let both', 'refuses at Company A']);
});
for (const { name, reach, expect, withdrawn: after, cause } of REACHES) {
  test(`paid at 10:07, never taken back, and the data reaches: ${name}`, async () => {
    const found = await at({ moment: 'in', reach });
    assert.equal(short(found), expect);
    assert.equal(found.gaps.find((gap) => gap.cause)?.cause, cause);
    // The released version doesn't read it, whatever it says.
    assert.equal(short(await at({ moment: 'in', reach }, async () => undefined)), 'preserved');
    assert.equal(Boolean(companyTicket({ moment: 'in', outcome: found.outcome }).open), expect !== 'preserved');
    assert.ok(inWords({ moment: 'in', reach: name, outcome: found.outcome, cause }));
  });
  test(`paid at 10:07, taken back at 10:05, and the data reaches: ${name}`, async () => {
    const found = await at({ moment: 'in', reach, withdrawn });
    assert.equal(short(found), after);
    assert.equal(Boolean(companyTicket({ moment: 'in', outcome: found.outcome }).open), after !== 'violated I6');
    if (after === 'violated I6') assert.match(inWords({ moment: 'in', reach: name, outcome: found.outcome }), /taken back before the bank paid/);
  });
}
test('the two companies have the same records until their data reaches the withdrawal', async () => {
  const clocks = await makeKeys(2);
  const same = [];
  for (const { name, reach } of REACHES) {
    const [a, b] = await Promise.all(COMPANIES.map((company) => makeMoment(clocks, { moment: 'in', reach, withdrawn: company.withdrawn })));
    if (JSON.stringify(a.packet) === JSON.stringify(b.packet)) same.push(name);
  }
  assert.deepEqual(same, ['9:59:00', 'It doesn\'t say']);
  assert.ok(together({ moment: 'in', same: true }).secret && !together({ moment: 'in', same: false }).secret);
});
test('only the company\'s answer differs between all of them', async () => {
  const clocks = await makeKeys(2);
  const packets = await Promise.all(REACHES.flatMap(({ reach }) => COMPANIES.map((company) => makeMoment(clocks, { moment: 'in', reach, withdrawn: company.withdrawn }))));
  const rest = packets.map(({ packet }) => JSON.stringify({ ...packet, statuses: packet.statuses.map(({ data_through: _reach, revoked_at: _back, proof: _proof, ...one }) => one) }));
  assert.equal(new Set(rest).size, 1);
});
test('10:07 and then 10:08: the receipt closes the bank\'s question, and not the company\'s', async () => {
  const { reach } = REACHES.find(({ cause }) => cause === 'data_within_clocks');
  const [paid, receipt] = [await at({ moment: 'paid', reach }), await at({ moment: 'in', reach })];
  assert.deepEqual([paid, receipt].map(({ outcome, gaps }) => [outcome, gaps[0].need, gaps[0].cause]), [['unresolved', 'receipt', undefined], ['unresolved', 'revocation_status', 'data_within_clocks']]);
  assert.deepEqual(['paid', 'in'].map((moment) => Boolean(bankTicket(moment).open)), [true, false]);
  assert.equal(companyTicket({ moment: 'in', outcome: receipt.outcome }).open, true);
});
for (const { name, operator, expect } of PLATFORMS) test(`before the payment, on the platform of: ${name}`, async () => {
  const found = await at({ moment: 'before', operator });
  assert.equal(short(found), expect);
  assert.equal(found.predicted, true);
  assert.ok(found.skipped.includes('receipt_present'));
  assert.equal(found.packet.effects, undefined, 'what is expected is never one of the records');
  const cards = cardsOf({ packet: found.packet, keys: {}, signers: {}, found, words: '' });
  assert.match(cards.at(-1).title, /^Before it happens: /);
  assert.ok(cards.at(-1).badges.some(({ text }) => text === 'A prediction'));
});
test('before the payment, where it was already taken back', async () => {
  for (const { operator } of PLATFORMS) assert.equal(short(await at({ moment: 'before', operator, withdrawn })), 'violated I6');
});
test('a changed record no longer counts, whichever it is', async () => {
  const packet = await packetOf(CASES[1].story);
  const late = structuredClone(packet);
  late.revocations[0].t += 600;
  assert.notEqual(await found(late), 'preserved');
  const early = structuredClone(await packetOf(CASES[0].story));
  early.mandates[0].principal = 'person:sam';
  assert.notEqual(await found(early), 'preserved');
});
test('somebody else\'s keys prove nothing', async () => {
  assert.notEqual(await found(await packetOf(CASES[0].story), (await makeKeys()).published), 'preserved');
});
test('the cards: a request with what came back, and a question that nobody answered', async () => {
  const cardsFor = async (name, change = () => {}) => {
    const packet = await packetOf(CASES.find((one) => one.name === name).story);
    change(packet);
    return cardsOf({ packet, keys: keys.published, signers: {}, found: await check(packet, keys.published), words: '' });
  };
  const of = (cards, kind) => cards.filter((one) => one.kind === kind);
  const refused = await cardsFor('Refused, but paid');
  assert.deepEqual(of(refused, 'request')[0].parts[1].value.map((one) => one.kind), ['decision', 'effect']);
  assert.match(of(refused, 'request')[0].then, /^It was refused\. What came of it is signed by/);
  assert.equal(of(await cardsFor('Withdrawal left out'), 'status')[0].badges[0].text, 'No answer');
  assert.match(of(await cardsFor('A late answer, from old data'), 'status')[0].then, /from data that reaches 10:04:00/);
  const changed = await cardsFor('Paid after it', (packet) => { packet.revocations[0].t += 600; });
  assert.ok(of(changed, 'withdrawal')[0].badges.some((one) => one.tone === 'bad') && !of(changed, 'permission')[0].badges.some((one) => one.tone === 'bad'), 'only the changed record no longer fits');
});
const read = (file) => JSON.parse(readFileSync(new URL(`../site/amep/examples/${file}.json`, import.meta.url), 'utf8'));
for (const { id, signers, cases } of EXAMPLES) {
  const published = read(`${id}/keys`);
  for (const { file, name, expect } of cases) test(`${id}: ${name}`, async () => {
    const example = read(`${id}/${file}`);
    assert.equal(await found(example, published), expect);
    // Everything that is signed is on a card, and the page can say who signed it.
    const checked = await check(example, published);
    const cards = cardsOf({ packet: example, keys: published, signers, found: checked, words: '' });
    const onCards = new Set(cards.flatMap(({ parts }) => parts.flatMap(({ value }) => value)));
    for (const [kind, records] of Object.entries(example)) if (Array.isArray(records)) for (const record of records) if (record.proof) assert.ok(onCards.has(record) && signers[record.proof.kid] && checked.fits(record), `${kind} ${record.proof.kid}`);
    if (expect !== 'preserved') return;
    example.mandates[0].principal += '-changed';
    assert.notEqual(await found(example, published), 'preserved');
  });
}
test('the verifier and the examples are the published ones, unchanged (@stafordtituss/amep 0.3.10)', () => {
  unchanged('amep-0.3.10.json');
});
test('the proposed verifier is pull requests 314, 328 and 330 together, with two lines at the top about that', () => {
  const [first, second, ...rest] = readFileSync(new URL('../site/amep/core-proposals.mjs', import.meta.url), 'utf8').split('\n');
  assert.ok([first, second].every((line) => line.startsWith('//')));
  const { 'core-proposals.mjs': hash } = JSON.parse(readFileSync(new URL('./amep-proposals.json', import.meta.url), 'utf8'));
  assert.equal(createHash('sha256').update(rest.join('\n')).digest('hex'), hash);
});
function unchanged(list) {
  const hashes = JSON.parse(readFileSync(new URL(`./${list}`, import.meta.url), 'utf8'));
  for (const [file, hash] of Object.entries(hashes)) assert.equal(createHash('sha256').update(readFileSync(new URL(`../site/amep/${file}`, import.meta.url))).digest('hex'), hash, file);
}
