// What the page says about the payment at 10:07 (reach.js), apart from the page so that the tests can read it.
/** What was found for one company, in words. */
export function inWords({ moment, reach, outcome, cause }) {
  if (outcome === 'violated') {
    return moment === 'before' ? 'As far as anybody knows now, the records would show that the payment was not allowed: Dana took the approval back at 10:05. This is a prediction and no evidence. The bank shouldn\'t pay.'
      : `The data reaches ${reach}, so what Dana did at 10:05 is in it. The approval had been taken back before the bank paid.`;
  }
  if (moment === 'before') {
    return outcome === 'preserved' ? 'As far as anybody knows now, the records would show that the payment was allowed. This is a prediction and no evidence. Nobody can check a receipt that doesn\'t exist yet.'
      : 'The agent\'s request and the company\'s answer are from the same moment, on the clocks of two firms. Nobody can say which came first. An answer from a few seconds later would settle it.';
  }
  const why = {
    data_behind: `The company says the approval still stands, but from data that stops at ${reach}, before the payment. Anything Dana did after that isn't in it.`,
    data_within_clocks: 'The company says the approval still stands. Its data reaches 10:07:00, and that is when the money left. Each clock may be two seconds off, so nobody can say whether the data reaches past the payment.',
    watermark_missing: 'The company says the approval still stands, but not how far its data had reached. Dana\'s approval asks for that, so the answer settles nothing.',
  }[cause];
  if (moment === 'paid') return why ?? 'The company\'s answer is there, but the bank\'s receipt isn\'t, so nobody has signed when the money left.';
  return why ?? `The data reaches ${reach}, past the payment by more than both clocks can be off. Dana had not taken it back.`;
}

/** The question for the bank. Both companies have the same one. */
export function bankTicket(moment) {
  const asks = 'Where is the receipt for the payment?';
  if (moment === 'before') return { asks, state: 'Not asked yet' };
  return moment === 'paid' ? { asks, state: 'Open: the bank says it paid, but the receipt is missing', open: true } : { asks, state: 'Closed by the receipt' };
}
/** The question for a company. It stays open until its records answer it. */
export function companyTicket({ moment, outcome }) {
  const asks = 'Did Dana\'s approval still stand at 10:07?';
  if (moment === 'before') return { asks, state: 'Not asked yet' };
  return { preserved: { asks, state: 'Closed: it did' }, violated: { asks, state: 'Closed: it didn\'t' } }[outcome] ?? { asks, state: 'Still open', open: true };
}

/** What the two answers say when they are put side by side. `same` is whether the records of both are the same. */
export function together({ moment, same }) {
  if (same) return { text: 'The two answers are the same. Which company took the approval back?', secret: 'Company A did, at 10:05. Company B never did. Neither answer can tell you that.' };
  return { text: moment === 'before' ? 'Company A\'s records already show that the approval was taken back at 10:05. Company B\'s show nothing of the kind.' : 'Now the two answers differ. Company A\'s records have caught up with what happened at 10:05.' };
}
