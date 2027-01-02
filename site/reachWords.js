// What the page says about the payment at 10:07 (reach.js), apart from the page so that the tests can read it.
/** The three questions at #london, in the order of the talk. Each shows only the times that it needs, by their names in REACHES or ASKS. */
export const LONDON = [
  { asks: 'Which company took the approval back?', moment: 'in', times: ['9:59:00'],
    setup: 'Dana is the CFO at two companies, and at both an agent may pay suppliers. At one of them Dana took that back at 10:05. The bank paid at both at 10:07. Each company says that the approval still stands, from data that stops at 9:59.' },
  { asks: 'Do the records cover the payment?', moment: 'in', times: ['10:06:55', '10:07:00', '10:07:05'],
    setup: 'Now the records catch up. The bank paid at 10:07:00, and each clock may be two seconds off.' },
  { asks: 'Should the bank have paid?', moment: 'asked', times: ['9:59:00', 'It doesn\'t say', '10:04:00', '10:05:30'],
    setup: 'Back to 10:06, when the bank asked. It pays only on data that is at most five minutes old. That is its own choice, and no part of AMEP.' },
];
/** Which of them an address asks for, if any. #london alone is the first. */
export const londonOf = (hash) => { const [, number] = /^#london(?:-([1-3]))?$/i.exec(hash) ?? [undefined, null]; return number === null ? undefined : LONDON[Number(number ?? 1) - 1]; };

const ago = (seconds) => (seconds < 60 ? `${seconds} seconds` : `${seconds / 60} minutes`);
/** What the bank does at 10:06, in words. */
export function bankWords({ decision, age, reach }) {
  if (decision === 'refuse') return `The company says that Dana took the approval back at 10:05. Its data reaches ${reach}, so that is in it. The bank doesn't pay.`;
  if (age === undefined) return 'The company says the approval still stands, but not how far its data had reached. The bank can\'t tell how old the data is, so it waits and asks for that.';
  if (decision === 'pay') return `The company says the approval still stands. Its data reaches ${reach}, ${ago(age)} before the bank asked. That is inside five minutes, so the bank pays.`;
  return `The company says the approval still stands, but its data stops at ${reach}, ${ago(age)} before the bank asked. That is more than five, so the bank waits and asks for newer data.`;
}
/** How the payment at 10:07 came about, from what the bank did at 10:06 at each company. */
export function before1007(decisions) {
  if (decisions.every((one) => one === 'pay')) return 'The bank\'s rule let both payments go at 10:07.';
  return decisions.includes('refuse') ? 'By its rule the bank refuses at Company A. Suppose it pays at both at 10:07 all the same.' : 'By its rule the bank should still be waiting. Suppose it pays at 10:07 all the same.';
}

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
  if (moment === 'before' || moment === 'asked') return { asks, state: 'Not asked yet' };
  return moment === 'paid' ? { asks, state: 'Open: the bank says it paid, but the receipt is missing', open: true } : { asks, state: 'Closed by the receipt' };
}
/** The question for a company. It stays open until its records answer it. */
export function companyTicket({ moment, outcome, decision, age }) {
  if (moment === 'asked') {
    const now = 'Does Dana\'s approval still stand at 10:06?';
    if (decision === 'wait') return { asks: now, state: age === undefined ? 'Open: how far does the data reach?' : 'Open: newer data is needed', open: true };
    return { asks: now, state: decision === 'pay' ? 'Recent enough for this bank' : 'Closed: it doesn\'t' };
  }
  const asks = 'Did Dana\'s approval still stand at 10:07?';
  if (moment === 'before') return { asks, state: 'Not asked yet' };
  return { preserved: { asks, state: 'Closed: it did' }, violated: { asks, state: 'Closed: it didn\'t' } }[outcome] ?? { asks, state: 'Still open', open: true };
}

/** What the two answers say when they are put side by side. `same` is whether the records of both are the same. */
export function together({ moment, same, decision }) {
  if (same) {
    return { text: 'The two answers are the same. Which company took the approval back?',
      secret: `Company A did, at 10:05. Company B never did. Neither answer can tell you that.${decision === 'pay' ? ' The bank kept to its rule, and still pays for Company A: the approval was taken back after the data stopped.' : ''}` };
  }
  return { text: moment === 'before' ? 'Company A\'s records already show that the approval was taken back at 10:05. Company B\'s show nothing of the kind.' : 'Now the two answers differ. Company A\'s records have caught up with what happened at 10:05.' };
}
