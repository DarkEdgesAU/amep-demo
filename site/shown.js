// One panel of cards for all parts of the page: the payment, the one at 10:07, and the other agents. It shows the one that was touched last.
import { KINDS, cardsOf, note, time } from './cards.js';
import { make, panel } from './panel/panel.js';

const host = document.getElementById('cards');
const shown = panel(host, { title: 'The records', kinds: KINDS, note, time, file: 'evidence', nothing: 'These records can\'t be read. Put them back to see them.', cleared: 'Cleared. Move a time or choose a case to see its records.' });
const have = {};
let which = 'payment';

const choose = Object.entries({ payment: 'The payment', reach: 'The one at 10:07', example: 'Other agents' }).map(([id, name]) => {
  const button = make('button', 'panel__button', name);
  button.type = 'button';
  button.dataset.which = id;
  button.addEventListener('click', () => showing(id));
  return button;
});
shown.actions.prepend(...choose);

function draw() {
  for (const button of choose) button.setAttribute('aria-pressed', String(button.dataset.which === which));
  shown.name(have[which]?.title ?? 'The records');
  shown.replace(have[which] ? cardsOf(have[which]) : []);
}
/** Shows that part. Where the panel is in the page, and not beside it, it goes to that part too. */
export function showing(id) {
  if (which === id) return;
  which = id;
  const place = document.getElementById(`${id}-cards`);
  if (host.parentElement !== place) place.append(host);
  draw();
}
/** What there is to show of a part, or nothing if it can't be read. */
export function present(id, what) {
  have[id] = what;
  if (which === id) draw();
}
