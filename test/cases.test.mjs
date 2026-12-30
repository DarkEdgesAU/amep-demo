import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { CASES, check, makeKeys, makePacket } from '../site/evidence.js';

const keys = await makeKeys();
const found = async (packet, published = keys.published) => { const v = await check(packet, published); return [v.outcome, v.invariant].filter(Boolean).join(' '); };
const packetOf = (story) => makePacket(keys, story);

for (const { name, story, expect } of CASES) test(name, async () => assert.equal(await found(await packetOf(story)), expect));

test('a receipt from the company itself is not enough for a payment', async () => {
  assert.equal(await found(await packetOf({ ...CASES[0].story, saw: 'gateway' })), 'unresolved I10');
});
test('nobody withdrew it', async () => {
  assert.equal(await found(await packetOf({ ...CASES[1].story, withdrawn: undefined })), 'preserved');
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
test('the verifier is the published one, unchanged (@stafordtituss/amep 0.3.10)', () => {
  const hashes = JSON.parse(readFileSync(new URL('./amep-0.3.10.json', import.meta.url), 'utf8'));
  for (const [file, hash] of Object.entries(hashes)) assert.equal(createHash('sha256').update(readFileSync(new URL(`../site/amep/${file}`, import.meta.url))).digest('hex'), hash, file);
});
