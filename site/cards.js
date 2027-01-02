// The records of a packet as cards: what was asked, and what was answered. Nothing is added to them: an invocation is a request, and its decision and effect are what came back.
import { round } from './panel/panel.js';

export const KINDS = {
  permission: { name: 'Permission', icon: `${round(8, 14, 4.5)}M11.200 10.800 20 2.500M16 6l3 3` },
  request: { name: 'What the agent asked', icon: 'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5' },
  withdrawal: { name: 'Taken back', icon: 'M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3' },
  status: { name: 'Does it still stand?', icon: `${round(12, 12, 9)}M12 7v5l3.500 2` },
  meaning: { name: 'What the call means', icon: 'M5 4h9a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM8.500 9h5M8.500 12.500h5' },
  rule: { name: 'The bank\'s rule', icon: 'M3 9.500 12 4l9 5.500zM5.500 10v7M10 10v7M14 10v7M18.500 10v7M3.500 20h17' },
  verdict: { name: 'The check', icon: 'M12 3 4.500 6v5.500c0 4.500 3 8 7.500 9.500 4.500-1.500 7.500-5 7.500-9.500V6zM8.500 12l2.500 2.500 4.500-5' },
};

const TIMES = ['t', 'nbf', 'exp', 'expiry', 'as_of', 'data_through', 'revoked_at', 'action_t'];
const PLAIN = {
  principal: 'who gives it', issuer: 'who signs for them', subject_agent: 'to this agent', ceiling: 'nothing more serious than this', nbf: 'from', exp: 'until', expiry: 'until', status_ref: 'where to ask whether it still stands',
  authority_ref: 'under this permission', approval_ref: 'with this approval', interpretation_ref: 'read like this', actor: 'the agent', effect: 'how serious it is', observed_by: 'who saw it', invocation_digest: 'for exactly this request',
  effect_digest: 'for exactly this action', approver: 'who approved it', presence: 'how they were there', kid: 'whose key', sig: 'the signature over this record', target: 'about this permission', phase: 'when it was decided', reason: 'why', released: 'data that went out', skipped: 'what only a receipt can show', action_t: 'when the money left', margin: 'how far apart, in seconds', bound: 'how far both clocks may be off together, in seconds', clock_skew: 'how far this clock may be off, in seconds',
  recipient: 'to whom', operator: 'who holds this key', roles: 'what it may sign', limits: 'how much', standing: 'whether the person may still give it', disposition: 'what became of the call', invocation: 'which request',
};
const MARKED = {
  status_watermark: 'an answer has to say how far its data had reached', predicted: 'judged before it happened', cause: 'why it stays open', coverage: 'whether the data reaches past the payment',
  actions: 'what it may do', resources: 'on what', action: 'what', resource: 'on what', t: 'when', as_of: 'when the answer was given', data_through: 'how far its data had reached', revoked_at: 'when it was taken back',
  age: 'how old the data was when the bank asked, in seconds', limit: 'how old this bank lets it be, in seconds', decision: 'what the bank does',
  outcome: 'what was found', invariant: 'the rule that decided it', mode: 'what was done about it',
};
export const note = (name) => (Object.hasOwn(MARKED, name) ? { text: MARKED[name], marked: true } : Object.hasOwn(PLAIN, name) ? { text: PLAIN[name] } : undefined);
const seconds = (value) => (typeof value === 'string' ? Date.parse(value) / 1000 : value);
/** Some examples count from nought, and not from a date. */
export const clock = (value) => {
  const at = seconds(value);
  return Number.isFinite(at) && at > 1e9 ? new Date(at * 1000).toLocaleTimeString('en-US', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit', second: '2-digit' }) : undefined;
};
export const time = (name, value) => (TIMES.includes(name) && typeof value === 'number' && clock(value) ? `${new Date(value * 1000).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })}, ${clock(value)}` : undefined);

const TONES = { preserved: 'good', violated: 'bad', unresolved: 'wait' };
const capital = (text) => text[0].toUpperCase() + text.slice(1);
const list = (value) => (Array.isArray(value) ? value.filter((one) => one && typeof one === 'object') : []);

/**
 * `signers` names who holds each key. `found` is the verifier's answer, with `fits(record)`: whether its signature does.
 * `words` is what the page says of the verdict. With `rule`, the bank decided by its own rule, and the verifier wasn't asked.
 */
export function cardsOf({ packet, keys, signers, found, words, rule }) {
  const cards = [];
  const who = (record) => signers[record.proof?.kid] ?? 'somebody unknown';
  const badges = (...records) => [
    ...new Set(records.map((one) => `Signed by ${who(one)}`))].map((text) => ({ text })).concat(records.some((one) => !found.fits(one)) ? [{ text: 'A signature doesn\'t fit', tone: 'bad' }] : []);
  const put = (group, id, card) => cards.push({ group: { id: group, title: group }, key: id, ...card });

  const ALLOWED = 'What was allowed';
  const HAPPENED = 'What happened';
  const AFTER = rule ? 'What the company says' : 'What is known afterwards';
  list(packet.mandates).forEach((one, i) => put(ALLOWED, `mandate-${i}`, {
    kind: 'permission', from: 'AMEP: mandate', title: 'What the agent may do', at: clock(one.claims?.nbf), badges: badges(one),
    then: `${one.principal} lets ${one.subject_agent} do ${list(packet.mandates).length > 1 ? 'part of ' : ''}this: ${[one.claims?.actions].flat().join(', ')}`, parts: [{ title: 'What was signed', value: one }],
  }));
  list(packet.approvals).forEach((one, i) => put(ALLOWED, `approval-${i}`, {
    kind: 'permission', from: 'AMEP: approval', title: 'One exact action was approved', at: clock(one.nbf), badges: badges(one), then: `By ${one.approver}. It is good for that action only.`, parts: [{ title: 'What was signed', value: one }],
  }));

  const events = [
    ...list(packet.invocations).map((one, i) => {
      const decisions = list(packet.decisions).filter((other) => other.invocation === one.id);
      const effects = list(packet.effects).filter((other) => other.invocation === one.id);
      const statements = list(packet.call_statements).filter((other) => other.invocation === one.id);
      const answers = [...decisions.map((value) => ['decision', value]), ...effects.map((value) => ['effect', value]), ...statements.map((value) => ['call_statement', value])];
      const refused = decisions.some((other) => other.mode === 'deny');
      const saw = [...new Set([...effects, ...statements].map(who))].join(' and ');
      const undone = statements.length > 0 && statements.every((other) => other.disposition === 'not_executed');
      return [seconds(one.t), {
        kind: 'request', from: `AMEP: ${['invocation', ...new Set(answers.map(([name]) => name.replace('_', ' ')))].join(', ')}`, title: `The agent asked: ${one.declared?.action}`, at: clock(one.t), badges: badges(one, ...answers.map(([, value]) => value)),
        then: [refused && 'It was refused.', !answers.length ? 'Nobody signed what came of it.' : undone && !effects.length ? `It didn't happen, says ${saw}.` : saw ? `What came of it is signed by ${saw}.` : ''].filter(Boolean).join(' '),
        parts: [
          { title: 'Request', value: one },
          !answers.length ? { title: 'Response', text: 'There is none in the records.' } : { title: 'Response', value: answers.length === 1 ? answers[0][1] : answers.map(([, value]) => value) },
        ],
      }, `invocation-${i}`];
    }),
    ...list(packet.revocations).map((one, i) => [seconds(one.t), {
      kind: 'withdrawal', from: 'AMEP: revocation', title: 'The permission was taken back', at: clock(one.t), badges: badges(one), then: one.reason, parts: [{ title: 'What was signed', value: one }],
    }, `revocation-${i}`]),
  ].sort((a, b) => a[0] - b[0]);
  for (const [, card, id] of events) put(HAPPENED, id, card);

  const statuses = list(packet.statuses);
  const asked = (mandate) => mandate?.revocation?.status_ref ?? mandate?.standing?.status_ref;
  statuses.forEach((one, i) => {
    const where = asked(list(packet.mandates).find((other) => other.id === one.target));
    const back = one.revoked_at !== undefined || (one.standing !== undefined && one.standing !== 'in_force');
    put(AFTER, `status-${i}`, {
      kind: 'status', from: 'AMEP: status', title: 'Does the permission still stand?', at: clock(one.as_of), badges: badges(one),
      then: back ? `Not any more${one.revoked_at === undefined ? '' : `: it ended${clock(one.revoked_at) ? ` at ${clock(one.revoked_at)}` : ''}`}.` : one.data_through === undefined ? `Yes, as far as was known${clock(one.as_of) ? ` at ${clock(one.as_of)}` : ''}.` : `Yes, from data that reaches ${clock(one.data_through) ?? 'some earlier time'}.`,
      parts: [...(where ? [{ title: 'Request', value: { GET: where } }] : []), { title: 'Response', value: one }],
    });
  });
  list(packet.mandates).filter((one) => asked(one) && !statuses.some((other) => other.target === one.id)).forEach((one, i) => put(AFTER, `no-status-${i}`, {
    kind: 'status', from: 'AMEP: status', title: 'Does the permission still stand?', badges: [{ text: 'No answer', tone: 'wait' }], then: 'The permission says where to ask, and the records hold no answer.',
    parts: [{ title: 'Request', value: { GET: asked(one) } }, { title: 'Response', text: 'There is none in the records.' }],
  }));
  list(packet.interpretations).forEach((one, i) => put(AFTER, `interpretation-${i}`, {
    kind: 'meaning', from: 'AMEP: interpretation', title: 'How the request is read', badges: badges(one), then: 'Which rules turned the call into an action, a thing and how serious it is.', parts: [{ title: 'What was signed', value: one }],
  }));

  if (rule) {
    const { decision, age, limit, off } = rule;
    put('What the bank does', 'rule', {
      kind: 'rule', from: 'The bank\'s own rule, and not AMEP', title: capital(decision), then: words, badges: [{ text: capital(decision), tone: { pay: 'good', refuse: 'bad', wait: 'wait' }[decision] }],
      parts: [{ title: 'What it goes by', value: { age: age ?? 'unknown', limit, bound: off } }, { title: 'What it does', value: { decision } }],
    });
    return cards;
  }
  const ids = Object.fromEntries(Object.entries(packet).filter(([, value]) => Array.isArray(value)).map(([name, value]) => [name, value.map((one) => one?.id ?? one?.kind ?? 'unnamed')]));
  const { outcome, invariant, reason, gaps, status_basis, predicted, skipped } = found;
  put('The check', 'verdict', {
    kind: 'verdict', from: 'The AMEP verifier, in this browser', title: predicted ? `Before it happens: ${outcome}` : capital(outcome), then: words, badges: [{ text: capital(outcome), tone: TONES[outcome] }, ...(predicted ? [{ text: 'A prediction' }] : [])],
    parts: [
      { title: 'Request: the packet and the keys', value: { packet: ids, keys: Object.fromEntries(Object.entries(keys).map(([kid, { roles, operator, clock_skew }]) => [kid, { roles, operator, clock_skew }])) } },
      { title: 'Response', value: { outcome, ...(invariant ? { invariant } : {}), reason, ...(predicted ? { predicted, skipped } : {}), ...(gaps?.length ? { gaps } : {}), ...(status_basis ? { status_basis } : {}) } },
    ],
  });
  return cards;
}
