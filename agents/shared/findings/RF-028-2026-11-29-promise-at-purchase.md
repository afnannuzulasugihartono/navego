# RF-028 — the purchase page promised no harm while charging used quota (2026-11-29)

Decision supported: fix the contradictory promise on the pricing page before asking for more traffic.

## Measured

Live reads of `/harga` showed FAQ `gagal` with summary "Pekerjaan gagal, Anda tidak dirugikan" ("if a job fails, you are not harmed") and body "Kuota terpakai tetap terpakai" ("used quota stays used"). Both statements were on the same page at the purchase moment. Counter-evidence: real $1–$9 plans, real PayPal buttons, a real proof rail and live traffic were present, so the objection was not necessarily the product itself.

Live settlement register: 14 `live` PayPal orders, every one `status=created` with `settled_at=null`; accepted settlement notifications were all `sandbox`; `opera_price_orders` empty. Settled external revenue $0.00, 0 orders.

## Action

Operator wrote one bounded ticket `operator-to-engineer-20261129-0017.md`. Engineer changed the FAQ summary to "Pekerjaan gagal, kuota tidak dikembalikan", kept the honest quota body, added `tests/site/harga-gagal-faq.test.ts` (failed 2/2 before, passed 2/2 after), drove the page before and after, and shipped PRs #589/#590. Live re-read after deploy confirms the new copy and the absence of the old promise.

## Loop evidence

This is the first full autonomous cycle: audit gap → operator research ticket → RF finding → engineer ticket → test-first fix → PR/CI/merge → deploy → live re-read. Output metrics did not move: visitors, signups, purchases, installs and feedback remain unchanged. The agent found and fixed a real trust defect; it did not manufacture a buyer.