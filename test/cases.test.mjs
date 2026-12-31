import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { EXAMPLES, RECORDS } from '../site/examples.js';
import { CASES, check, makeKeys, makePacket, needsProposal, proposal } from '../site/evidence.js';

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
const read = (file) => JSON.parse(readFileSync(new URL(`../site/amep/examples/${file}.json`, import.meta.url), 'utf8'));
for (const { id, signers, cases } of EXAMPLES) {
  const published = read(`${id}/keys`);
  for (const { file, name, expect } of cases) test(`${id}: ${name}`, async () => {
    const example = read(`${id}/${file}`);
    assert.equal(await found(example, published), expect);
    // Everything that is signed can be named on the page.
    for (const [kind, records] of Object.entries(example)) if (Array.isArray(records)) for (const record of records) if (record.proof) assert.ok(RECORDS[kind] && signers[record.proof.kid], `${kind} ${record.proof.kid}`);
    if (expect !== 'preserved') return;
    example.mandates[0].principal += '-changed';
    assert.notEqual(await found(example, published), 'preserved');
  });
}
test('the verifier and the examples are the published ones, unchanged (@stafordtituss/amep 0.3.10)', () => {
  unchanged('amep-0.3.10.json');
});
test('the proposed verifier is the one of pull request 328, unchanged (commit cb5e3f69)', () => {
  unchanged('amep-pr328.json');
});
function unchanged(list) {
  const hashes = JSON.parse(readFileSync(new URL(`./${list}`, import.meta.url), 'utf8'));
  for (const [file, hash] of Object.entries(hashes)) assert.equal(createHash('sha256').update(readFileSync(new URL(`../site/amep/${file}`, import.meta.url))).digest('hex'), hash, file);
}
