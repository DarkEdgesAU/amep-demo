// One payment at 10:07, looked at before it, after it, and when the bank's receipt is there. Only how far the data behind the company's answer had reached changes.
import { PLATFORMS, REACHES, check, makeKeys, makeMoment, proposal } from './evidence.js';
import { inWords, tickets } from './reachWords.js';
import { present, showing } from './shown.js';

const $ = (id) => document.getElementById(`reach-${id}`);
const MOMENTS = [{ name: 'Before the payment', moment: 'before' }, { name: '10:07, the money left', moment: 'paid' }, { name: '10:08, the bank\'s receipt is in', moment: 'in' }];
const chosen = { moment: MOMENTS[2], reach: REACHES[0], platform: PLATFORMS[0] };
let keys;
let run = 0;

const SIGNERS = { company: 'the company', platform: 'the agent\'s platform', gateway: 'the company\'s gateway', bank: 'the bank' };
const capital = (text) => text[0].toUpperCase() + text.slice(1);

async function tell() {
  const mine = ++run;
  const { moment } = chosen.moment;
  const before = moment === 'before';
  for (const [id, list, name] of [['moments', MOMENTS, 'moment'], ['cutoffs', REACHES, 'reach'], ['platforms', PLATFORMS, 'platform']]) [...$(id).children].forEach((button, i) => button.setAttribute('aria-pressed', String(list[i] === chosen[name])));
  $('cutoff').hidden = before;
  $('platform').hidden = !before;
  const { packet, published, predicted } = await makeMoment(keys, { moment, reach: chosen.reach.reach, operator: chosen.platform.operator });
  const found = await check(packet, published, await proposal(predicted));
  const released = before ? undefined : await check(packet, published);
  if (mine !== run) return;
  const at = { moment, reach: chosen.reach.name, outcome: found.outcome, cause: found.gaps?.find(({ cause }) => cause)?.cause };
  $('outcome').textContent = capital(found.outcome);
  $('outcome').className = `stamp ${found.outcome}`;
  $('predicted').hidden = !before;
  $('plain').textContent = inWords(at);
  $('released').hidden = !released || released.outcome === found.outcome;
  $('tickets').replaceChildren(...tickets(at).map(({ who, asks, state, open }) => {
    const item = document.createElement('li');
    for (const [name, text] of Object.entries({ strong: who, span: asks, b: state })) item.append(Object.assign(document.createElement(name), { textContent: text }));
    item.className = open ? 'open' : '';
    return item;
  }));
  present('reach', { title: before ? 'The payment at 10:07, before it goes' : `The payment at 10:07, seen at ${moment === 'paid' ? '10:07' : '10:08'}`, packet, keys: published, signers: SIGNERS, found, words: $('plain').textContent });
}

function choices(id, list, name) {
  $(id).append(...list.map((one) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: one.name });
    button.addEventListener('click', () => { chosen[name] = one; showing('reach'); void tell(); });
    return button;
  }));
}

choices('moments', MOMENTS, 'moment');
choices('cutoffs', REACHES, 'reach');
choices('platforms', PLATFORMS, 'platform');
try {
  keys = await makeKeys(2);
  await tell();
} catch {
  $('outcome').textContent = 'Can\'t run here';
  $('plain').textContent = 'This browser can\'t make Ed25519 signatures.';
}
