// What the page says about the payment at 10:07 (reach.js), apart from the page so that the tests can read it.
/** What was found, in words. */
export function inWords({ moment, reach, outcome, cause }) {
  if (moment === 'before') {
    return outcome === 'preserved' ? 'As far as anybody knows now, the records would show that the payment was allowed. This is a prediction and no evidence. Nobody can check a receipt that doesn\'t exist yet.'
      : 'The agent\'s request and the company\'s answer are from the same moment, on the clocks of two firms. Nobody can say which came first. An answer from a few seconds later would settle it.';
  }
  const why = {
    data_behind: 'The company answered at 10:07:30, but from data that stops at 10:06:55, before the payment. What Dana did after that isn\'t in it.',
    data_within_clocks: 'The data reaches 10:07:00, and that is when the money left. Each clock may be two seconds off, so nobody can say whether the data reaches past the payment.',
    watermark_missing: 'The company answered at 10:07:30, but doesn\'t say how far its data had reached. Dana\'s approval asks for that, so the answer settles nothing.',
  }[cause];
  if (moment === 'paid') return why ? `The bank's receipt is still missing. ${why}` : 'The bank\'s receipt is still missing, so nobody has said when the money left.';
  return why ?? `The data reaches ${reach}, past the payment by more than both clocks can be off. Dana had not taken it back.`;
}

/** The two questions that stay with somebody until they are answered. */
export function tickets({ moment, outcome }) {
  const bank = { who: 'The bank', asks: 'Did the money leave, and when?' };
  const company = { who: 'The company', asks: 'Did Dana\'s approval still stand at that moment?' };
  if (moment === 'before') return [{ ...bank, state: 'Not asked yet' }, { ...company, state: 'Not asked yet' }];
  if (moment === 'paid') return [{ ...bank, state: 'Open', open: true }, { ...company, state: 'Open', open: true }];
  const settled = outcome === 'preserved';
  return [{ ...bank, state: 'Closed by the receipt' }, { ...company, state: settled ? 'Closed: it did' : 'Still open', open: !settled }];
}
