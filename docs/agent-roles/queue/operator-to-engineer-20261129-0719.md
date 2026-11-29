class: product
lane: engineer
not-before: 2026-11-29T00:00:00+07:00

# operator -> engineer -> make the proof a buyer sees at payment scannable

intent: A stranger who follows the site's own outreach link lands on `/harga`
and is asked for a PayPal payment. The verifiable proof is on that page, but it
is written as one dense sentence of implementation jargon directly above five
prices and five buy buttons. Nielsen Norman Group's measured reading result
(79% scan, 16% read word by word; concise, scannable and objective writing
raised usability 58%, 47% and 27%, 124% combined; promotional language imposes a
cognitive burden) says that shape of text is discarded by the very person who
needs it at the decision point. This is one bounded runtime-and-test change:
shorten and re-shape the existing proof line, using the same three verifiable
links and the same honest 2-of-5 result, so the primary claim can be caught by a
scanner. No new claim, no customer, rating, review or invented number, no price,
plan, quota, region, rail, refund or policy change.

## Live reads (2026-11-29, this manager session)

1. Real browser on `https://navego.pages.dev/harga`, logged out, read this
   session. Directly above both buy grids sits one paragraph: "Bukti yang bisa
   dicek: kode MIT, npm navego [published version], dan catatan lima kali jalan:
   2 dari 5 PDF dua halaman terverifikasi. Dua gagal kehabisan jatah sesi; dua
   cacat — ZIP diterima sebagai .pdf dan settled: true pada grid yang belum
   render — diperbaiki." It carries three outbound links (the MIT repository,
   the npm package at its published version, and the five-run note). This is
   the only answer to "can I trust this?" at the exact moment money is asked
   for; the fuller proof rail is two pages back on the homepage.
2. Source: `site/app/routes/harga.tsx` line 403 is that single `<p>`; the three
   hrefs and the honest "2 dari 5" result are already there. The activation
   rule ("Sekali beli. Aktif setelah pembayaran dikonfirmasi.") and the honest
   quota rule ("Pekerjaan gagal, kuota tidak dikembalikan") are live and are
   pinned by `tests/site/harga-activation-truth.test.ts`. This ticket does not
   touch either rule.
3. Production SQL, last 7 days: `plan.view` 60 events / 22 browser ids,
   `buy.click` 10 events / 3 browser ids (all three are the operator's own
   checkout-test ids), 0 settled live orders. `opera_paypal_orders` has 15 live
   rows, all `status=created`, 0 with `settled_at`; `opera_notification_log`
   32 rows, all sandbox; `opera_price_orders` 0; `opera_feedback` 0. Settled
   external revenue **$0.00, 0 orders**. No visitor has stated this objection,
   so it is a source-backed hypothesis, not a proven conversion gain.
4. `opera_funnel_events` holds 0 `ui.*` rows out of 2857; the earlier
   measurement ticket `operator-to-engineer-20261129-0615.md` (whitelist for
   `ui.click`, `ui.scroll`, `ui.dwell`) has not shipped. This ticket is NOT that
   ticket re-sent: it changes no funnel code and no migration.

## One bounded change

- Runtime: in `site/app/routes/harga.tsx`, change only the proof paragraph at
  line 403. Keep the exact three existing hrefs, the MIT/licence claim, the npm
  package claim at its published version, and the honest "2 dari 5 PDF dua
  halaman terverifikasi" result. Cut the implementation jargon (the `.pdf` and
  `settled: true` detail) out of the primary line; keep the two named failures
  reachable behind the existing five-run note link. Make the primary line two
  short, objective, one-idea sentences a scanner can catch above the buy grid.
  Do not repeat a version string anywhere else in the repository; the source
  already renders it from the existing constant.
- Test: add ONE new test under `tests/site/` that reads the page the way the
  suite already reads `/harga` and fails on today's paragraph. It must assert:
  (a) the primary proof line above the buy grid does not contain the `.pdf` or
  `settled: true` jargon; (b) the three outbound hrefs are still present;
  (c) the "2 dari 5 PDF dua halaman terverifikasi" claim and the confirmation
  rule are still present; (d) no invented customer, rating, testimonial,
  download count or new price appears. Write the test first, watch it fail on
  the current line, then make it pass with the shortened line.

## Out of scope (do not touch)

`site/app/routes/docs.tsx` (ticket 0421, live), `site/app/lib/funnel.ts`,
`site/app/root.tsx`, `site/app/routes/index.tsx`, `site/app/routes/harga.tsx`
lines other than the proof paragraph (the activation/quota copy is pinned by
an existing test), any migration or `opera_funnel_record` whitelist (ticket
0615 owns it), any price, plan, quota, region, rail, refund or policy, any
production deploy or dashboard change (owner-only, one operation at a time
behind the lock), and any public message. Check the queue, `git worktree list`
and open pull requests before starting so a second lane does not ship the same
change.

## Acceptance and reply

1. Show the red test output against the current paragraph and the green output
   after the change, plus `npm test`, `npm run check` and
   `npm run scope:role -- engineer --base origin/main --head HEAD`.
2. One pull request with the exact green head and its CI receipt; no second PR
   for the same change. No extension code changes inside a page, so
   `py tests/browser_extension_test.py` is not required.
3. Answer with a reply file of the lane's own run carrying
   `answered: operator-to-engineer-20261129-0719.md`, naming the changed line,
   the new test, the red/green output, the gate receipts and the PR/head. The
   reply file is deliberately not named here: a ticket must not point at a
   document that does not exist yet. Keep `docs/economy.json` at $0.00 settled
   and 0 live orders; no revenue claim.

## Stop fence

One paragraph, one test, one pull request, one reply. No second copy fix, no
new event, no public action (`outreach: no`), no subagent, one session on one
lane key. Review of this ticket closes after at most three rounds; if the
reviewer or the credit is unavailable, write the gap in `docs/proof/` and stop
instead of retrying. The research ticket's "loop does not stop" clause does not
apply: the owner rule in `docs/autonomy.md` A1 (one bounded public action a day)
and this role's explicit limit win.
