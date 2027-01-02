// One payment at 10:07 at two companies. One took the approval back at 10:05, the other never did. What changes is how far the data behind their answers had reached.
import { COMPANIES, PLATFORMS, REACHES, check, makeKeys, makeMoment, proposal } from './evidence.js';
import { bankTicket, companyTicket, inWords, together } from './reachWords.js';
import { present, showing } from './shown.js';

const $ = (id) => document.getElementById(`reach-${id}`);
const MOMENTS = [{ name: 'Before the payment', moment: 'before' }, { name: '10:07, the bank says it paid', moment: 'paid' }, { name: '10:08, the bank\'s receipt is in', moment: 'in' }];
const chosen = { moment: MOMENTS[2], reach: REACHES[0], platform: PLATFORMS[0], company: COMPANIES[0] };
let keys;
let run = 0;

const SIGNERS = { company: 'the company', platform: 'the agent\'s platform', gateway: 'the company\'s gateway', bank: 'the bank' };
const capital = (text) => text[0].toUpperCase() + text.slice(1);
const make = (name, className, textContent = '') => Object.assign(document.createElement(name), { className, textContent });
const pressed = (buttons, list, one) => [...buttons].forEach((button, i) => button.setAttribute('aria-pressed', String(list[i] === one)));

const places = COMPANIES.map((company) => {
  const place = { box: make('article', 'company'), stamp: make('strong', 'stamp', 'Checking'), predicted: make('span', 'predicted', 'A prediction'), plain: make('p', 'plain'), ticket: make('p', 'ticket'), see: make('button', '', `Show ${company.name}'s records`) };
  place.see.type = 'button';
  place.see.addEventListener('click', () => { chosen.company = company; showing('reach'); void tell(); });
  place.box.append(make('h3', '', company.name), place.stamp, place.predicted, place.plain, place.ticket, place.see);
  $('companies').append(place.box);
  return place;
});
function ticket(place, who, { asks, state, open }) {
  place.replaceChildren(...(who ? [make('strong', '', who)] : []), make('span', '', asks), make('b', '', state));
  place.classList.toggle('open', Boolean(open));
}

async function look(company) {
  const { moment } = chosen.moment;
  const { packet, published, predicted } = await makeMoment(keys, { moment, reach: chosen.reach.reach, operator: chosen.platform.operator, withdrawn: company.withdrawn });
  const found = await check(packet, published, await proposal(predicted));
  const released = moment === 'before' ? undefined : await check(packet, published);
  const words = inWords({ moment, reach: chosen.reach.name, outcome: found.outcome, cause: found.gaps?.find(({ cause }) => cause)?.cause });
  return { company, packet, published, found, released, words };
}

async function tell() {
  const mine = ++run;
  const { moment } = chosen.moment;
  const before = moment === 'before';
  pressed($('moments').children, MOMENTS, chosen.moment);
  pressed($('cutoffs').children, REACHES, chosen.reach);
  pressed($('platforms').children, PLATFORMS, chosen.platform);
  pressed(places.map(({ see }) => see), COMPANIES, chosen.company);
  $('cutoff').hidden = before;
  $('platform').hidden = !before;
  const both = await Promise.all(COMPANIES.map(look));
  if (mine !== run) return;
  both.forEach(({ found, words }, i) => {
    const { stamp, predicted, plain, ticket: place } = places[i];
    stamp.textContent = capital(found.outcome);
    stamp.className = `stamp ${found.outcome}`;
    predicted.hidden = !before;
    plain.textContent = words;
    ticket(place, '', companyTicket({ moment, outcome: found.outcome }));
  });
  ticket($('bank'), 'The bank', bankTicket(moment));
  const { text, secret } = together({ moment, same: JSON.stringify(both[0].packet) === JSON.stringify(both[1].packet) });
  $('ask').textContent = text;
  $('secret').textContent = secret ?? '';
  $('secret').hidden = true;
  $('tell').hidden = !secret;
  const differs = both.filter(({ found, released }) => released && released.outcome !== found.outcome);
  $('released').hidden = !differs.length;
  $('released').textContent = differs.length ? `AMEP 0.3.10, the released version, says ${differs[0].released.outcome} for ${differs.length === 2 ? 'both' : differs[0].company.name}. It doesn't read how far the data had reached.` : '';
  const { company, packet, published, found, words } = both[COMPANIES.indexOf(chosen.company)];
  present('reach', { title: `${company.name}: the payment at 10:07, ${before ? 'before it goes' : `seen at ${moment === 'paid' ? '10:07' : '10:08'}`}`, packet, keys: published, signers: SIGNERS, found, words });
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
$('tell').addEventListener('click', () => { $('secret').hidden = false; $('tell').hidden = true; });
try {
  keys = await makeKeys(2);
  await tell();
} catch {
  for (const { stamp, plain } of places) { stamp.textContent = 'Can\'t run here'; plain.textContent = 'This browser can\'t make Ed25519 signatures.'; }
}
