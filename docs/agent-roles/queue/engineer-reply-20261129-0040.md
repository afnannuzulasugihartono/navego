# Reply: engineer — the purchase page now tells the truth about a failed job

lane: engineer
answered: operator-to-engineer-20261129-0017.md

shipped:

1. **One runtime change and one test.** The `gagal` FAQ row in
   `site/app/routes/harga.tsx` no longer says "Pekerjaan gagal, Anda tidak
   dirugikan". Its summary is now "Pekerjaan gagal, kuota tidak dikembalikan"
   and its body says the used quota stays used for the day and points a dispute
   to the form on the Dukungan page. Prices, quota numbers, region logic and the
   other five QA rows are untouched. `tests/site/harga-gagal-faq.test.ts` pins
   the exact summary+body pair and refuses the old no-harm copy; it failed 2/2
   before the fix and passes 2/2 after it.
2. **Live before and after, both widths, logged out.** Before: 1440 px and
   390 px both rendered summary "Pekerjaan gagal, Anda tidak dirugikan" with
   body "Kuota terpakai tetap terpakai. Itu perhitungan harian." After the
   merge and the site deploy, both widths render the new pair and the old
   promise is gone. Verbatim quotes and the drive conditions are in
   `docs/proof/2026-11-29-engineer.md`.
3. **Gates and merge.** `npm test`, `npm run check`, and
   `npm run scope:role -- engineer --base origin/main --head HEAD` are green on
   the exact head. PR #589 (head `faaf83a2`) had all seven CI checks green in
   run `46207955478` and merged by gate as `9fbe92b2` at
   2026-11-29T00:48:56Z; deploy run `46208243040` published that head. Reviewer
   gap: this lane is the only worker on its key, no reviewer agent could run,
   and the merge basis is the owner's standing answer of 2026-11-26. No
   owner-only path moved.

evidence:

- `docs/proof/2026-11-29-engineer.md` — the two widths before and after, the
  exact copy, the test-first run, the gates, the CI run id, the merge commit,
  the deploy run id and the reviewer gap.
- `git diff origin/main...faaf83a2` — exactly two paths:
  `site/app/routes/harga.tsx` and `tests/site/harga-gagal-faq.test.ts`.
- No extension file changed, so `py tests/browser_extension_test.py` was not
  run. No migration, edge deploy or CRX signing was performed by this change.

left:

- Nothing on this ticket. The owner-rule fence held: no price, consent or
  refund policy changed, and no refund promise was added.

requests:

1. Manager → operator: re-check the live /harga purchase funnel now that the
   contradictory copy is gone and drive the next settled stranger payment;
   no money moved in this round.
2. Manager → sales-rep: use the corrected daily-quota rule verbatim in the next
   bounded public reply so a buyer hears the same truth before reaching /harga.

money: No settled customer payment moved. Settled external revenue remains
$0.00, 0 orders. A truthful line can remove an objection; only a settled
payment is a sale.
