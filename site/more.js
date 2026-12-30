import { check } from './evidence.js';
import { EXAMPLES, RECORDS } from './examples.js';

const $ = (id) => document.getElementById(`example-${id}`);
const make = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
const load = async (file) => { const answer = await fetch(`amep/examples/${file}.json`); if (!answer.ok) throw new Error(file); return answer.text(); };
let example;
let one;
let text = '';
let keys;
let run = 0;

async function judge() {
  const mine = ++run;
  const changed = $('packet').value !== text;
  let packet;
  let found;
  try {
    packet = JSON.parse($('packet').value);
    found = await check(packet, keys);
  } catch { /* said below */ }
  if (mine !== run) return;
  const outcome = found?.outcome ?? 'unresolved';
  $('outcome').textContent = found ? outcome[0].toUpperCase() + outcome.slice(1) : 'Unreadable';
  $('outcome').className = `stamp ${outcome}`;
  $('plain').textContent = !found ? 'The records can\'t be read any more. Check for a missing comma or quote.' : changed ? 'This is the verdict on the records as you changed them.' : one.what;
  $('words').textContent = found ? `In the verifier's own words: ${found.invariant ? `${found.invariant}, ` : ''}${found.reason}` : '';
  if (!found) return;
  $('records').replaceChildren(...Object.entries(RECORDS).flatMap(([kind, what]) => (Array.isArray(packet[kind]) ? packet[kind] : []).map((record) => {
    const item = document.createElement('li');
    item.append(make('b', what), `Signed by ${example.signers[record?.proof?.kid] ?? 'somebody unknown'}`);
    return item;
  })));
}

async function show(next) {
  one = next;
  [...$('cases').children].forEach((button, i) => button.setAttribute('aria-pressed', String(example.cases[i] === one)));
  const mine = ++run;
  try {
    const files = await Promise.all([load(`${example.id}/${one.file}`), load(`${example.id}/keys`)]);
    if (mine !== run) return;
    [text, keys] = [files[0], JSON.parse(files[1])];
    // As the box gives it back, whatever the line ends were.
    $('packet').value = text;
    text = $('packet').value;
    await judge();
  } catch {
    if (mine !== run) return;
    $('outcome').textContent = 'Not loaded';
    $('outcome').className = 'stamp unresolved';
    $('plain').textContent = 'This example could not be loaded. Choose it again to retry.';
    $('words').textContent = '';
    $('records').replaceChildren();
  }
}

function tell(next) {
  example = next;
  [...document.getElementById('stories').children].forEach((button, i) => button.setAttribute('aria-pressed', String(EXAMPLES[i] === example)));
  document.getElementById('story-title').textContent = example.title;
  document.getElementById('story-about').textContent = example.about;
  $('cases').replaceChildren(...example.cases.map((c) => { const button = make('button', c.name); button.type = 'button'; button.addEventListener('click', () => show(c)); return button; }));
  const link = make('a', 'The example in the AMEP repository');
  link.href = `https://github.com/stafordtituss/amep/tree/v0.3.10/interop/${example.id}`;
  $('source').replaceChildren(link, ' has the reasoning and the limits, by its author.');
  return show(example.cases[1]);
}

document.getElementById('stories').append(...EXAMPLES.map((e) => { const button = make('button', e.name); button.type = 'button'; button.addEventListener('click', () => tell(e)); return button; }));
$('packet').addEventListener('input', judge);
$('restore').addEventListener('click', () => { $('packet').value = text; judge(); });
tell(EXAMPLES[0]);
