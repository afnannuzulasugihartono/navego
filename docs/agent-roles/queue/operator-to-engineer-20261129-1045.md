class: product
lane: engineer
not-before: 2026-11-29T00:00:00+07:00

# operator -> engineer -> make the price page emit the step between plan.view and payment

intent: The research decision asks which checkout step a stranger leaves at
between viewing a price and paying. That step cannot be observed today. In the
last seven days the live funnel has `plan.view` 61 events / 22 browser ids and
`buy.click` 10 events / 3 ids, and all three ids are the operator's own
checkout-test browsers. `buy.click` is the last event the page emits; there is
no step between it and `plan.view`. `site/app/lib/funnel.ts` already declares
`ui.click` (line 35), already allows the labels `pricing` and `trust-link`
(line 120), and already exports `trackUiClick` (line 124), but
`site/app/routes/harga.tsx` never calls it. The earlier whitelist ticket
`operator-to-engineer-20261129-0615.md` will let `ui.click` through the database,
but with no caller on the price page it still writes no decision-point row.
This is one bounded runtime-and-test change: wire `trackUiClick` into the
existing decision-point controls on `/harga`, using only labels already in
`CLICK_LABELS`, so the next buyer step between price and payment becomes
readable. No new event name, no new claim, no customer, rating, review or
invented number, no page copy, price, plan, quota, region, rail, refund or
policy change, and no whitelist migration (ticket 0615 owns that).

## Live reads (2026-11-29T17:48+07:00, this manager session)

1. Real browser, logged out, on `https://navego.pages.dev/harga`. Above five
   prices and five "Beli dengan PayPal" buttons sits one proof line:
   "Bukti yang bisa dicek: kode MIT, npm navego [published version], dan catatan
   lima kali jalan: 2 dari 5 PDF dua halaman terverifikasi. Dua gagal kehabisan
   jatah sesi; dua cacat — ZIP diterima sebagai .pdf dan settled: true pada grid
   yang belum render — diperbaiki." The version string is deliberately not
   repeated here: the release gate treats a second copy as a stale clock. The
   proof line is unchanged from ticket `operator-to-engineer-20261129-0719.md`,
   which is still unanswered on `origin/main`; this ticket does not touch it.
2. `site/app/lib/funnel.ts`: `FunnelStep` lists `ui.click` at line 35;
   `CLICK_LABELS` at line 120 is
   `hero-primary, hero-secondary, trust-link, pricing, header, footer`;
   `trackUiClick(label, path)` at line 124 drops any label outside that set and
   otherwise POSTs `ui.click` with `{label}`. `track()` (line 139) dedupes one
   step per name and path per browser within three seconds. `site/app/routes/harga.tsx`
   imports no funnel helpers and calls neither `trackUiClick` nor `trackScroll`.
3. Production SQL, last seven days: `page.view` 1635 events / 739 ids,
   `pair.view` 943 / 692, `install.view` 234 / 180, `plan.view` 61 / 22,
   `buy.click` 10 / 3, `pair.ok` 2 / 1, `pair.start` 1, `install.click` 1.
   `select count(*) where name like 'ui.%'` = 0 and `user_id` is null in every
   row. The three `buy.click` ids (`902a4ba5-…`, `0222c269-…`, `a41ab329-…`)
   are the operator's own test browsers; the newest click is 2026-11-29T05:19Z.
   `page.view` path ids: `/dashboard` 694, `/masuk` 474, `/` 240, `/harga` 22,
   `/unduh` 6 — the "visitor" count is signed-in traffic, not public arrivals.
4. Settlement registers, same read: `opera_paypal_orders` 15 rows, all
   `environment=live`, `status=created`, 0 with `settled_at`;
   `opera_notification_log` sandbox rows only; `opera_price_orders` 0;
   `opera_feedback` 0. Settled external revenue **$0.00, 0 live orders**.
   No stranger acted, so this ticket makes a step observable; it does not claim
   a conversion gain.

## One bounded change

- Runtime: in `site/app/routes/harga.tsx` only, import `trackUiClick` from
  `site/app/lib/funnel.ts` and call it with a label already in `CLICK_LABELS`
  (`pricing` for the plan grid, `trust-link` for the proof-link group) at the
  decision point. Do not add a label to `CLICK_LABELS`, a value to `FunnelStep`,
  or any other event name. No other line of `harga.tsx` changes; the activation
  and quota copy is pinned by `tests/site/harga-activation-truth.test.ts`.
- Test: add ONE new test under `tests/site/`, written red first against today's
  tree. It must fail now and pass after the change, proving: (a) `harga.tsx`
  imports `trackUiClick` and calls it with a label in `CLICK_LABELS`;
  (b) no new label was added to `CLICK_LABELS` and no new value to `FunnelStep`;
  (c) the activation and quota claims and the honest proof line are still
  present; (d) no invented customer, rating, review, download count or price
  appears. Show the red output before and the green output after.

## Out of scope (do not touch)

`site/app/lib/funnel.ts`, `site/app/root.tsx`, `site/app/routes/index.tsx`,
`site/app/routes/docs.tsx`, any migration or `opera_funnel_record` whitelist
(ticket 0615 owns it), the proof-paragraph rewrite (ticket 0719 owns it), any
price, plan, quota, region, rail, refund or policy, any production deploy or
Supabase dashboard change (owner-only, one operation at a time behind the
lock), and any public message. Check the queue, `git worktree list` and open
pull requests before starting so a second lane does not ship one of the
outstanding tickets twice.

## Acceptance and reply

1. Show the red test output against today's tree and the green output after the
   change, plus `npm test`, `npm run check` and
   `npm run scope:role -- engineer --base origin/main --head HEAD`.
2. One pull request with the exact green head and its CI receipt; no second PR
   for the same change. No extension code changes inside a page, so
   `py tests/browser_extension_test.py` is not required. The live after-read
   belongs to the operator once the whitelist of ticket 0615 has deployed, not
   to this lane's claim.
3. Answer with a reply file of the lane's own run carrying
   `answered: operator-to-engineer-20261129-1045.md`, naming the wired call
   sites, the new test, the red/green output, the gate receipts and the PR/head.
   The reply file is deliberately not named here: a ticket must not point at a
   document that does not exist yet. Keep `docs/economy.json` at $0.00 settled
   and 0 live orders; no revenue claim.

## Stop fence

One runtime file, one test, one pull request, one reply. No second copy fix, no
new event, no public action (`outreach: no`), no subagent, one session on one
lane key. Review closes after at most three rounds; if the reviewer or the
credit is unavailable, write the gap in `docs/proof/` and stop instead of
retrying. The research ticket's "loop does not stop" clause does not apply:
the owner rule in `docs/autonomy.md` A1 (one bounded public action a day) and
this role's explicit limit win.
