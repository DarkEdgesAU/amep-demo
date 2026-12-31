import { CASES, START, check, makeKeys, makePacket, needsProposal, proposal } from './evidence.js';

const $ = (id) => document.getElementById(id);
const time = (seconds) => new Date((START + seconds) * 1000).toLocaleTimeString('en-US', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit', second: '2-digit' });
const LANES = ['withdrawn', 'sent', 'paid'];
const options = $('options');
let keys;
let packet;
let run = 0;

const storyNow = () => {
  const { told, saw, took, refused } = options.elements;
  return { ...(took.checked ? { withdrawn: Number($('withdrawn').value) } : {}), sent: Number($('sent').value), paid: Number($('paid').value), refused: refused.checked, saw: saw.value, told: told.value };
};

/** What the verifier found, in words. Only for what this page can bring about: for the rest its own words are there. */
function inWords({ outcome, invariant }, story, changed) {
  if (changed) return { preserved: 'The records you changed still show that the payment was allowed.', violated: 'With your change, the records show something that was not allowed.', unresolved: 'With your change, the records no longer prove anything about this payment.' }[outcome];
  if (outcome === 'preserved') return story.withdrawn === undefined ? 'Dana allowed it, and had not taken it back when the money left.' : `Dana allowed it, and the money had left before Dana took it back at ${time(story.withdrawn)}.`;
  if (invariant === 'I6' && outcome === 'violated') return story.sent < story.withdrawn ? 'The agent asked in time, but the money left after Dana had taken it back. What counts is when the money leaves.' : 'Dana had already taken it back.';
  if (invariant === 'I6') return 'The payment and the withdrawal are too close together. Neither clock is exact enough to say which came first.';
  if (invariant === 'I11') return 'The request was refused, and the money left all the same.';
  if (invariant === 'I7' && story.told === 'behind') return `The company answered after the payment, at ${time(1200)}, but from data that only reached ${time((story.withdrawn ?? story.sent) - 60)}. It can\'t show whether anything changed after that.`;
  if (invariant === 'I7') return story.told === 'old' ? 'The status is true, but it is from before the payment. It can\'t show whether anything changed after that.' : 'Dana\'s approval says where to ask whether it still stands, and there is no answer from there. So somebody left something out.';
  if (invariant === 'I10') return 'Only the company\'s own gateway says that the money left. For a payment, somebody else has to say so too, such as the bank.';
  return '';
}
const KINDS = {
  mandates: ['Dana lets the agent pay suppliers', 'the company'], invocations: ['The agent asks for a payment', 'the company'], decisions: ['The request is refused', 'the company'],
  effects: ['The money left', null], revocations: ['Dana took it back', 'the company'], statuses: ['Whether the approval still stands', 'the company'],
};

async function judge(changed) {
  const mine = ++run;
  let found;
  let problem;
  let before;
  try {
    const shown = changed ? JSON.parse($('packet').value) : packet;
    const proposed = needsProposal(shown);
    found = await check(shown, keys.published, proposed ? await proposal() : undefined);
    if (proposed) before = await check(shown, keys.published);
  } catch (error) {
    problem = error instanceof SyntaxError ? 'That is not JSON any more. Check for a missing comma or quote.' : 'The records can\'t be read any more.';
  }
  if (mine !== run) return;
  const outcome = found?.outcome ?? 'unresolved';
  $('outcome').textContent = found ? outcome[0].toUpperCase() + outcome.slice(1) : 'Unreadable';
  $('outcome').className = `stamp ${outcome}`;
  $('plain').textContent = problem ?? (inWords(found, storyNow(), changed) || `The verifier says: ${found.reason}.`);
  $('proposal').hidden = !before;
  if (before) $('released').textContent = before.outcome === outcome ? `also says ${outcome}` : `says ${before.outcome}`;
  const again = document.createElement('b');
  again.className = outcome;
  again.textContent = $('outcome').textContent;
  $('words').replaceChildren(again, problem ? `: ${problem}` : `. In the verifier's own words: ${found.invariant ? `${found.invariant}, ` : ''}${found.reason}`);
}

async function tell() {
  const story = storyNow();
  for (const lane of LANES) document.querySelector(`output[for=${lane}]`).textContent = lane === 'withdrawn' && story.withdrawn === undefined ? 'Never' : time(Number($(lane).value));
  for (const lane of LANES) $(lane).setAttribute('aria-valuetext', time(Number($(lane).value)));
  $('withdrawn').disabled = story.withdrawn === undefined;
  $('withdrawn').parentElement.classList.toggle('off', story.withdrawn === undefined);
  const same = (one) => ['withdrawn', 'sent', 'paid', 'saw', 'told'].every((name) => one[name] === story[name]) && !!one.refused === story.refused;
  [...$('buttons').children].forEach((button, i) => button.setAttribute('aria-pressed', String(same(CASES[i].story))));
  const mine = ++run;
  const made = await makePacket(keys, story);
  if (mine !== run) return;
  packet = made;
  $('packet').value = JSON.stringify(packet, null, 2);
  $('records').replaceChildren(...Object.entries(KINDS).filter(([kind]) => packet[kind]?.length).map(([kind, [what, who]]) => {
    const item = document.createElement('li');
    const title = document.createElement('b');
    title.textContent = what;
    item.append(title, `Signed by ${who ?? (story.saw === 'bank' ? 'the bank' : 'the company\'s gateway')}`);
    return item;
  }));
  await judge(false);
}

function show(story) {
  const { told, saw, took, refused } = options.elements;
  for (const lane of LANES) if (story[lane] !== undefined) $(lane).value = story[lane];
  took.checked = story.withdrawn !== undefined; refused.checked = !!story.refused; told.value = story.told; saw.value = story.saw;
  return tell();
}

for (const { name, story } of CASES) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = name;
  button.addEventListener('click', () => show(story));
  $('buttons').append(button);
}
for (const lane of LANES) $(lane).addEventListener('input', () => {
  // Money does not leave before it was asked for: the other one moves along.
  if (lane === 'sent' && Number($('paid').value) < Number($('sent').value)) $('paid').value = $('sent').value;
  if (lane === 'paid' && Number($('sent').value) > Number($('paid').value)) $('sent').value = $('paid').value;
  tell();
});
options.addEventListener('change', tell);
$('packet').addEventListener('input', () => judge($('packet').value !== JSON.stringify(packet, null, 2)));
$('restore').addEventListener('click', tell);
$('save').addEventListener('click', () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([`{"packet":${$('packet').value},"keys":${JSON.stringify(keys.published)}}\n`], { type: 'application/json' }));
  link.download = 'payment-evidence.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});

try {
  keys = await makeKeys();
  await show(CASES[2].story);
} catch {
  $('outcome').textContent = 'Can\'t run here';
  $('plain').textContent = 'This browser can\'t make Ed25519 signatures. Use a current version of Chrome, Edge, Firefox or Safari, over https.';
}
