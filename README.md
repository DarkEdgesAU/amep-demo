# Was the agent still allowed to pay?

A page about one question: a CFO lets an agent pay suppliers and takes it back at 10:05. What can the bank prove afterwards about a payment around that time?

You move the times. Your browser signs each party's records with new keys, checks them, and shows the verdict. There is no server, and nothing is sent anywhere.

```
node --test test/*.test.mjs                    # every case, and that nothing of AMEP's was changed
node serve.mjs                                 # then open http://localhost:8080
```

One of the seven cases needs a change to AMEP that isn't released: the company answers after the payment, but from data that stops before the withdrawal. AMEP 0.3.10 calls that preserved.
[Pull request 328](https://github.com/stafordtituss/amep/pull/328) lets an answer say how far its data had reached (`data_through`), and then it is unresolved. The page shows both. The case is Iman Schrock's, from
[openid/authzen#746](https://github.com/openid/authzen/issues/746).

The records are cards, beside the page or in it. An invocation is a request, and its decision and effect are the response, so a card shows them together, with every field explained. A question that the records don't answer has a card too.
Change a record, and its card says that the signature no longer fits. `site/cards.js` makes the cards. The panel in `site/panel/` knows nothing of AMEP, and is the same as in [shared-signals-demo](https://github.com/DarkEdgesAU/shared-signals-demo).

Below it are 26 cases from the AMEP project's own examples: a coding agent, a hospital order, a tool that changed after its review, and payments per request. Their packets and keys are in
`site/amep/examples/`, unchanged, from `interop/` at v0.3.10. The words about them, in `site/examples.js`, are this page's. The tests check that each still gives the verdict that AMEP publishes for it.

The records and the verifier are the [Agentic Mandate Evidence Protocol (AMEP)](https://github.com/stafordtituss/amep) by Staford Titus Selvaraj. `site/amep/` has `core.mjs` and `sdk.mjs` from
`@stafordtituss/amep` 0.3.10, unchanged, with their `LICENSE.txt` (Apache-2.0) and `NOTICE.txt`. `core-pr328.mjs` is `packages/js/src/core.mjs`
from pull request 328 at commit `cb5e3f69`, unchanged and under the same licence. It is used only for an answer that says how far its data had reached. When AMEP releases the change, it goes, and the released files
are updated. This is an independent demonstration, and isn't certified or endorsed by the AMEP project.
