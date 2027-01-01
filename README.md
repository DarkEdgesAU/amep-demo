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

"How far did the answer's data reach?" is one payment at 10:07:00 on clocks that may be two seconds off. Nobody takes the approval back. Only how far the data behind the company's answer reached changes:

| The data reaches | AMEP with the change | AMEP 0.3.10 |
| --- | --- | --- |
| 10:06:55 | unresolved: behind | preserved |
| 10:07:00 | unresolved: can't tell, with these clocks | preserved |
| 10:07:05 | preserved | preserved |
| it doesn't say | unresolved | preserved |

At 10:07 two questions are open. The bank's receipt at 10:08 closes the bank's. The company's stays open until its data reaches past the payment. You can also look before the payment: the verdict is then a prediction and no evidence, as in
[pull request 314](https://github.com/stafordtituss/amep/pull/314). Nothing that is only expected is put among the records.

The records are cards, beside the page or in it. An invocation is a request, and its decision and effect are the response, so a card shows them together, with every field explained. A question that the records don't answer has a card too.
Change a record, and its card says that the signature no longer fits. `site/cards.js` makes the cards. The panel in `site/panel/` knows nothing of AMEP, and is the same as in [shared-signals-demo](https://github.com/DarkEdgesAU/shared-signals-demo).

Below it are 26 cases from the AMEP project's own examples: a coding agent, a hospital order, a tool that changed after its review, and payments per request. Their packets and keys are in
`site/amep/examples/`, unchanged, from `interop/` at v0.3.10. The words about them, in `site/examples.js`, are this page's. The tests check that each still gives the verdict that AMEP publishes for it.

The records and the verifier are the [Agentic Mandate Evidence Protocol (AMEP)](https://github.com/stafordtituss/amep) by Staford Titus Selvaraj. `site/amep/` has `core.mjs` and `sdk.mjs` from
`@stafordtituss/amep` 0.3.10, unchanged, with their `LICENSE.txt` (Apache-2.0) and `NOTICE.txt`. `core-proposals.mjs` is `packages/js/src/core.mjs`
with pull requests 314 (`c052b4ef`), 328 (`c26a81f7`) and 330 (`d95a6d74`) merged, under the same licence and with two lines at the top that say so. It is used only for how far an answer's data had reached, and for a payment that hasn't happened.
When AMEP releases the changes, it goes, and the released files are updated. This is an independent demonstration, and isn't certified or endorsed by the AMEP project.
