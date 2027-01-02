// One payment at 10:07 at two companies. One took the approval back at 10:05, the other never did. What changes is how far the data behind their answers had reached.
import { ASKS, COMPANIES, PLATFORMS, REACHES, bankDecides, check, makeKeys, makeMoment, proposal } from './evidence.js';
import { LONDON, bankTicket, bankWords, before1007, companyTicket, inWords, londonOf, together } from './reachWords.js';
import { present, showing } from './shown.js';

const $ = (id) => document.getElementById(`reach-${id}`);
const MOMENTS = [{ name: '10:06, the bank asks', moment: 'asked' }, { name: 'Before the payment', moment: 'before' }, { name: '10:07, the bank says it paid', moment: 'paid' }, { name: '10:08, the bank\'s receipt is in', moment: 'in' }];
const chosen = { moment: MOMENTS[0], ask: ASKS[0], reach: REACHES[0], platform: PLATFORMS[0], company: COMPANIES[0] };
let keys;
let run = 0;
let talk;

const SIGNERS = { company: 'the company', platform: 'the agent\'s platform', gateway: 'the company\'s gateway', bank: 'the bank' };
const LOOKS = { pay: 'preserved', refuse: 'violated', wait: 'unresolved' };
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

const questions = LONDON.map(({ asks }, i) => {
  const link = Object.assign(make('a', '', asks), { href: `#london-${i + 1}` });
  document.getElementById('london').append(link);
  return link;
});
/** Goes by the address: one of the three questions, or the whole page. */
function follow() {
  const was = talk;
  talk = londonOf(location.hash);
  if (talk) {
    chosen.moment = MOMENTS.find(({ moment }) => moment === talk.moment);
    if (talk.moment === 'asked') chosen.ask = ASKS.find(({ name }) => name === talk.times[0]);
    else chosen.reach = REACHES.find(({ name }) => name === talk.times[0]);
    document.getElementById('london-setup').textContent = talk.setup;
    scrollTo(0, 0);
  } else if (was) document.getElementById('reach').scrollIntoView();
  questions.forEach((link, i) => (LONDON[i] === talk ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current')));
}

async function look(company) {
  const { moment } = chosen.moment;
  if (moment === 'asked') {
    const { packet, published } = await makeMoment(keys, { moment, reach: chosen.ask.reach, withdrawn: company.withdrawn });
    const rule = await bankDecides(packet, published);
    return { company, packet, published, rule, found: { fits: rule.fits }, words: bankWords({ ...rule, reach: chosen.ask.name }) };
  }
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
  const asked = moment === 'asked';
  pressed($('moments').children, MOMENTS, chosen.moment);
  pressed($('asks').children, ASKS, chosen.ask);
  pressed($('cutoffs').children, REACHES, chosen.reach);
  pressed($('platforms').children, PLATFORMS, chosen.platform);
  pressed(places.map(({ see }) => see), COMPANIES, chosen.company);
  $('asked').hidden = !asked;
  $('cutoff').hidden = before || asked || talk?.times.length === 1;
  for (const [id, list] of [['asks', ASKS], ['cutoffs', REACHES]]) [...$(id).children].forEach((button, i) => { button.hidden = Boolean(talk) && !talk.times.includes(list[i].name); });
  $('platform').hidden = !before;
  const both = await Promise.all(COMPANIES.map(look));
  if (mine !== run) return;
  $('story').textContent = asked ? 'This bank pays only on data that is at most five minutes old. That is its own choice, and no part of AMEP.' : before ? '' : before1007(chosen.ask.expect);
  both.forEach(({ found, words, rule }, i) => {
    const { stamp, predicted, plain, ticket: place } = places[i];
    stamp.textContent = capital(rule?.decision ?? found.outcome);
    stamp.className = `stamp ${rule ? LOOKS[rule.decision] : found.outcome}`;
    predicted.hidden = !before;
    plain.textContent = words;
    ticket(place, '', companyTicket({ moment, outcome: found.outcome, ...rule }));
  });
  ticket($('bank'), 'The bank', bankTicket(moment));
  const { text, secret } = together({ moment, same: JSON.stringify(both[0].packet) === JSON.stringify(both[1].packet), decision: both[0].rule?.decision });
  $('ask').textContent = text;
  $('secret').textContent = secret ?? '';
  $('secret').hidden = true;
  $('tell').hidden = !secret;
  const differs = both.filter(({ found, released }) => released && released.outcome !== found.outcome);
  $('released').hidden = !differs.length;
  $('released').textContent = differs.length ? `AMEP 0.3.10, the released version, says ${differs[0].released.outcome} for ${differs.length === 2 ? 'both' : differs[0].company.name}. It doesn't read how far the data had reached.` : '';
  const { company, packet, published, found, words, rule } = both[COMPANIES.indexOf(chosen.company)];
  present('reach', { title: asked ? `${company.name}: the bank asks at 10:06` : `${company.name}: the payment at 10:07, ${before ? 'before it goes' : `seen at ${moment === 'paid' ? '10:07' : '10:08'}`}`, packet, keys: published, signers: SIGNERS, found, words, rule });
}

function choices(id, list, name) {
  $(id).append(...list.map((one) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: one.name });
    button.addEventListener('click', () => {
      chosen[name] = one;
      // A later answer doesn't come from older data than the one that the bank already had.
      if (name === 'ask' && one.reach !== null && chosen.reach.reach !== null && one.reach > chosen.reach.reach) chosen.reach = REACHES.find(({ reach }) => reach > one.reach);
      showing('reach');
      void tell();
    });
    return button;
  }));
}

choices('moments', MOMENTS, 'moment');
choices('asks', ASKS, 'ask');
choices('cutoffs', REACHES, 'reach');
choices('platforms', PLATFORMS, 'platform');
$('tell').addEventListener('click', () => { $('secret').hidden = false; $('tell').hidden = true; });
follow();
try {
  keys = await makeKeys(2);
  addEventListener('hashchange', () => { follow(); void tell(); });
  await tell();
} catch {
  for (const { stamp, plain } of places) { stamp.textContent = 'Can\'t run here'; plain.textContent = 'This browser can\'t make Ed25519 signatures.'; }
}
