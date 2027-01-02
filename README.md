# Was the agent still allowed to pay?

A page about one question: a CFO lets an agent pay suppliers and takes it back at 10:05. What can the bank prove afterwards about a payment around that time?

You move the times. Your browser signs each party's records with new keys, checks them, and shows the verdict. There is no server, and nothing is sent anywhere.

```
node --test test/*.test.mjs                    # every case, and that nothing of AMEP's was changed
node serve.mjs                                 # then open http://localhost:8080
```

One of the seven cases needs a change to AMEP that isn't released: the company answers after the payment, but from data that stops before the withdrawal. AMEP 0.3.10 calls that preserved.
[Pull request 328](https://github.com/stafordtituss/amep/pull/328) lets an answer say how far its data had reached (`data_through`) and an approval ask for that, and then it is unresolved. The page shows both. The case is Iman Schrock's, from
[openid/authzen#746](https://github.com/openid/authzen/issues/746).

"How far did the answer's data reach?" is one payment at 10:07:00, on clocks that may be two seconds off, at two companies. Dana at Company A took the approval back at 10:05. At Company B nobody did. Only the company's answer changes: how far its data
had reached, and the withdrawal as soon as its data includes it. That a company reports it then is an assumption.

| The data reaches | Company A, taken back at 10:05 | Company B, never taken back | AMEP 0.3.10 |
| --- | --- | --- | --- |
| 9:59:00 | unresolved: behind | unresolved: behind | preserved for both |
| 10:06:55 | violated | unresolved: behind | violated, preserved |
| 10:07:00 | violated | unresolved: can't tell, with these clocks | violated, preserved |
| 10:07:05 | violated | preserved | violated, preserved |
| it doesn't say | unresolved | unresolved | preserved for both |

In the first row and the last, the records of the two companies are the same to the letter: the page signs both with the same keys, so that nothing else differs. That is the point of it, and it comes from Iman Schrock and Tejaswi Naidu on the AuthZEN list.

Before that, at 10:06, the bank asks. It pays only on data that is at most five minutes old. That is this bank's own rule and no part of AMEP, so it says pay, wait or refuse, and not a verdict. The age is that of the data, and not of the answer:

| The data reaches | Company A, taken back at 10:05 | Company B, never taken back |
| --- | --- | --- |
| 9:59:00 | wait | wait |
| it doesn't say | wait | wait |
| 10:04:00 | pay | pay |
| 10:05:30 | refuse | pay |

At 10:04:00 the bank keeps to its rule and still pays after the approval was taken back. Such a rule limits how long that can go unseen, and doesn't rule it out.

At 10:07 the bank says that it paid, and its receipt is missing. The receipt at 10:08 closes that question. The company's stays open until its data reaches the withdrawal, or past the payment. You can also look before the payment: the verdict is then a prediction and no evidence, as in
[pull request 314](https://github.com/stafordtituss/amep/pull/314). Nothing that is only expected is put among the records.

For a talk, add `#london` to the address. The page then shows only three questions and their answers, in large type: which company took the approval back, whether the records cover the payment, and whether the bank should have paid. `#london-1`, `#london-2` and `#london-3` open one of them, so a slide can link to it.

The records are cards, beside the page or in it. An invocation is a request, and its decision and effect are the response, so a card shows them together, with every field explained. A question that the records don't answer has a card too.
Change a record, and its card says that the signature no longer fits. `site/cards.js` makes the cards. The panel in `site/panel/` knows nothing of AMEP, and is the same as in [shared-signals-demo](https://github.com/DarkEdgesAU/shared-signals-demo).

Below it are 26 cases from the AMEP project's own examples: a coding agent, a hospital order, a tool that changed after its review, and payments per request. Their packets and keys are in
`site/amep/examples/`, unchanged, from `interop/` at v0.3.10. The words about them, in `site/examples.js`, are this page's. The tests check that each still gives the verdict that AMEP publishes for it.

The records and the verifier are the [Agentic Mandate Evidence Protocol (AMEP)](https://github.com/stafordtituss/amep) by Staford Titus Selvaraj. `site/amep/` has `core.mjs` and `sdk.mjs` from
`@stafordtituss/amep` 0.3.10, unchanged, with their `LICENSE.txt` (Apache-2.0) and `NOTICE.txt`. `core-proposals.mjs` is `packages/js/src/core.mjs`
with pull requests 314 (`c052b4ef`), 328 (`c26a81f7`) and 330 (`d95a6d74`) merged, under the same licence and with two lines at the top that say so. It is used only for how far an answer's data had reached, and for a payment that hasn't happened.
When AMEP releases the changes, it goes, and the released files are updated. This is an independent demonstration, and isn't certified or endorsed by the AMEP project.
