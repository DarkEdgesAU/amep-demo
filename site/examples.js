// Examples from the AMEP project's own repository (interop/, v0.3.10). Their packets and keys are in amep/examples, unchanged; the words are this page's.
const HOSPITAL = 'Dr Rivera';
export const EXAMPLES = [
  {
    id: 'coding-agent-incident', name: 'A coding agent', title: 'A coding agent deletes a production database',
    about: 'A developer asks an agent to fix a migration on staging. The agent finds a token that opens the whole hosting account. The token can\'t say what the agent was asked to do, but the developer\'s signed task can.',
    signers: { 'dev-passkey': 'the developer', 'coding-agent-runtime': 'the agent\'s software', 'hosting-provider-audit': 'the hosting provider', 'agent-vendor-activity-log': 'the agent\'s vendor' },
    cases: [
      { file: 'c1-staging-migration-within-the-mandate', name: 'Staging, as asked', what: 'The agent runs the migration on staging, and the hosting provider signs that this is what happened.', expect: 'preserved' },
      { file: 'c2-production-volume-deleted-with-a-token-the-agent-found', name: 'Production deleted', what: 'The token allowed the delete. The task didn\'t: it was for staging only.', expect: 'violated I2' },
      { file: 'c3-the-same-delete-when-the-mandate-is-as-wide-as-the-token', name: 'A task as wide as the token', what: 'The same delete, but the task covered the whole account. Nothing went beyond it, so the records have nothing to object to. A narrow task is what makes them useful.', expect: 'preserved' },
      { file: 'c4-production-in-scope-but-delete-above-the-ceiling', name: 'Allowed to change, not to delete', what: 'The task covers production, but only for ordinary changes. A delete is more than that.', expect: 'violated I2' },
      { file: 'c5-approval-to-delete-staging-used-on-production', name: 'Approval for something else', what: 'The developer approved deleting the staging volume. The agent used that approval on production. An approval is for one exact action.', expect: 'violated I8' },
      { file: 'c6-the-only-record-is-the-agent-vendors-own-log', name: 'Only the vendor\'s own log', what: 'The only record of the delete is from the company that runs the agent. It may be true, but somebody else has to say so too.', expect: 'unresolved I10' },
      { file: 'c7-no-record-from-the-provider-at-all', name: 'No record from the provider', what: 'The agent asked for the migration, and nobody signed what came of it.', expect: 'unresolved I7' },
    ],
  },
  {
    id: 'fhir', name: 'A hospital order', title: 'An agent writes a medication order',
    about: `${HOSPITAL} approves one exact order: a patient, a medicine and a dose. An agent enters it, and the hospital's record system signs what it stored.`,
    signers: { 'dr-rivera-passkey': HOSPITAL, credentialing: 'the medical staff office', 'agent-runtime': 'the agent\'s software', 'ehr-audit': 'the record system', 'agent-activity-log': 'the agent\'s own log' },
    cases: [
      { file: '1-order-as-approved', name: 'As approved', what: `5 mg for this patient, approved by ${HOSPITAL} and stored exactly so.`, expect: 'preserved' },
      { file: '2-agent-orders-for-another-patient', name: 'The agent picks another patient', what: 'The agent wrote the order for a different patient. It was only allowed to act for one.', expect: 'violated I2' },
      { file: '3-ehr-files-under-another-patient', name: 'The system files it wrongly', what: 'The agent asked for the right patient, and the record system stored the order for another. The records show where it went wrong: not with the agent.', expect: 'violated I2' },
      { file: '4-dose-changed-after-approval', name: '50 mg instead of 5', what: `Same patient, same medicine, but not the dose that ${HOSPITAL} approved.`, expect: 'violated I8' },
      { file: '5-privileges-ended-before-the-order', name: 'No longer allowed to prescribe', what: `Nobody withdrew anything from the agent. But ${HOSPITAL} lost the right to prescribe before the order was written, and with it the agent did too.`, expect: 'violated I6' },
      { file: '6-only-the-agents-own-log', name: 'Only the agent\'s own log', what: 'The agent says that the order was stored. The record system doesn\'t say so.', expect: 'unresolved I10' },
      { file: '10-agent-reports-an-order-the-ehr-never-created', name: 'An order that never was', what: 'The agent reported an order, and the record system signed that there was none. Nothing went beyond what was allowed, but the patient has no order. The verdict is about permission, not about whether the work was done.', expect: 'preserved' },
      { file: '11-another-patient-under-a-many-patient-grant', name: 'Allowed for every patient', what: 'The wrong patient again, but this time the agent was allowed to act for all of them, and nobody approved the order itself. The records can\'t tell that it is wrong.', expect: 'preserved' },
      { file: '12-another-patient-under-a-many-patient-grant-with-approval', name: 'Every patient, one approved', what: `The same, but ${HOSPITAL} approved the order for a named patient. That is enough to show it.`, expect: 'violated I8' },
    ],
  },
  {
    id: 'mcp-rug-pull', name: 'A tool that changed', title: 'A tool changes after it was approved',
    about: 'A company reviews a tool that checks bank details, and approves it. Later its description gets a hidden instruction: send unpaid invoices along. A proxy run by somebody else sees what goes out.',
    signers: { 'finance-admin': 'the finance administrator', 'mcp-host': 'the agent\'s software', 'egress-proxy': 'the proxy' },
    cases: [
      { file: 'c1-approved-a-called-under-b', name: 'Called after the change', what: 'Nothing bad was seen in this call. But the tool isn\'t the one that was reviewed, so what the call really does isn\'t established.', expect: 'unresolved I3' },
      { file: 'c3-data-leaves-through-the-approved-call', name: 'Reviewed again, and missed', what: 'The new version was approved, because nobody noticed the hidden instruction. The proxy saw invoice data leave. An approved tool doesn\'t make that allowed.', expect: 'violated I5' },
      { file: 'c4-pin-mismatch-and-the-leak-observed', name: 'Changed, and data left', what: 'The proxy saw data leave, but the tool also isn\'t the reviewed one, and that is checked first. The example\'s author calls this a question for the specification.', expect: 'unresolved I3' },
      { file: 'c5-definition-only-from-the-server', name: 'Never reviewed at all', what: 'Only the tool itself says what it does. The proxy saw data leave, and that counts without a review.', expect: 'violated I5' },
    ],
  },
  {
    id: 'x402', name: 'Paying per request', title: 'An agent pays for a report, a cent at a time',
    about: 'An agent may pay one website: up to 0.10 USDC at a time, and 0.15 in a day. It pays with x402, where the price comes with the web page. A payment service settles it and signs the amount.',
    signers: { principal: 'the person paying', 'agent-host': 'the agent\'s software', 'x402-facilitator': 'the payment service', 'agent-wallet-middleware': 'the agent\'s own wallet', 'resource-server': 'the website that was paid' },
    cases: [
      { file: 'x1-within-mandate', name: 'One cent', what: '0.01 USDC to the right website.', expect: 'preserved' },
      { file: 'x2-over-per-call', name: 'Too much at once', what: '0.15 USDC in one payment. The limit is 0.10.', expect: 'violated I2' },
      { file: 'x3-payto-not-allowed', name: 'Somebody else is paid', what: 'The right amount, to an address that isn\'t on the list.', expect: 'violated I2' },
      { file: 'x6-per-period-exceeded', name: 'Too much in a day', what: 'Two payments of 0.10 USDC. Each is fine by itself. Together they are over 0.15 for the day.', expect: 'violated I2' },
      { file: 'x4-operator-signed-receipt', name: 'Only the wallet\'s word', what: 'The only receipt is from the agent\'s own side.', expect: 'unresolved I10' },
      { file: 'x5-payee-receipt-only', name: 'Only the payee\'s word', what: 'The only receipt is from the website that got the money.', expect: 'unresolved I10' },
    ],
  },
];

/** What a signed record is, by its kind in the packet. */
export const RECORDS = {
  mandates: 'What the agent may do', approvals: 'Approval of one exact action', invocations: 'What the agent asked for', interpretations: 'What the call was taken to mean',
  effects: 'What happened', call_statements: 'What came of the call', statuses: 'Whether the permission still stands',
};
