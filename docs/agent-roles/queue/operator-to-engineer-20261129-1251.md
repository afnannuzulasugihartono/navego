class: product
lane: engineer
not-before: 2026-11-29T00:00:00+07:00

# operator -> engineer -> make the trust-rail price link a distinct decision step

intent: The revenue decision asks whether a stranger, now that the real starting USD price is visible on the landing first screen, clicks through to pricing and on to a settled payment, and which decision step (trust-rail price link, price-page proof, plan card, PayPal button) they leave at. The 1947 research ticket asserts the first-screen trust-rail price link is already instrumented. The live tree says otherwise: `site/app/routes/index.tsx:89` renders the in-paragraph `<Link to="/harga">harga</Link>` with no `onClick`, and only the hero CTA at line 141 calls `trackUiClick`. Ticket `operator-to-engineer-20261129-1231.md` was dispatched for this exact change but produced no runtime file, no test and no `answered:` reply — its only commit, `2652da93`, changed `docs/proof/traffic-trend.md`. Meanwhile `ui.click` has gone from 0 rows ever to 1 row: label `hero-primary`, path `/`, anon id `0222c269-…` (an operator checkout-test browser), at 2026-11-29T12:44:44Z. So the instrument is on, but the one click it recorded is ours and the decision step the question names is still invisible. This ticket narrows 1231 with one new criterion — the new `pricing` click must be provably distinct from the already-live `hero-primary` click — and makes no other change.

## Live reads (this manager session, 2026-11-29)

1. Real browser, logged out, on `https://navego.pages.dev/` and `/harga`. The
   first-screen cost item reads "Mulai $1 sekali bayar, berlaku satu bulan.
   Rincian ada di harga; biaya model ditagih penyedia AI Anda." and matches the
   JSON-LD `offers` from one `STARTING_PRICE_USD` constant. In the tree,
   `site/app/routes/index.tsx`: constant at line 21, JSON-LD at line 67, visible
   sentence at line 89; the `<Link to="/harga">harga</Link>` at line 89 has no
   `onClick`; the hero CTA at line 141 calls
   `trackUiClick('hero-primary', '/')`. `/harga` states "Sekali beli. Aktif
   setelah pembayaran dikonfirmasi." and carries the proof line and five real
   plans. The live published version string is deliberately not repeated here:
   the release gate treats a second copy as a stale release clock.
2. NN/G, "How Users Read on the Web" (https://www.nngroup.com/articles/how-users-read-on-the-web/),
   read live this session: 79% scan / 16% read word by word; scannable text
   starts with the conclusion; credibility is raised by outbound links and
   suffers when a page exaggerates; users detest marketese; concise 58%,
   scannable 47%, objective 27%, combined 124% better measured usability.
3. Production SQL (Supabase, last seven days): `page.view` 1736 events / 786
   ids, `pair.view` 1011 / 739, `install.view` 237 / 180, `ui.dwell` 93 / 30,
   `plan.view` 64 / 22, `buy.click` 10 / 3, `ui.scroll` 2 / 1, `ui.click` 1 / 1,
   `pair.ok` 2 / 1, `pair.start` 1, `install.click` 1. Across all rows
   `ui.click` is exactly 1: `{"path":"/","label":"hero-primary"}` from
   `0222c269-993a-464b-8d77-002ec8f503be` at 2026-11-29T12:44:44Z; there is no
   `pricing` or `trust-link` `ui.click` row. `user_id` is null in every funnel
   row. `page.view` path ids: `/dashboard` 741, `/masuk` 521, `/` 240, `/harga`
   22, `/unduh` 6 — the "786 ids" figure is signed-in traffic, not public
   landing traffic. The three `buy.click` ids are the operator's own
   checkout-test browsers; zero stranger acted events.
4. Settlement registers, same read: `opera_paypal_orders` 15 rows, all
   `environment=live`, `status=created`, 0 with `settled_at`, 3300 cents quoted;
   `opera_notification_log` 32 rows, all `environment=sandbox` (14 accepted, 18
   rejected), 0 live; `opera_price_orders` 0; `opera_feedback` 0. Settled
   external revenue **$0.00, 0 live orders**. This change makes one step
   readable; it does not claim a conversion gain.

## One bounded change

- Runtime: `site/app/routes/index.tsx` **only**. On the existing
  `<Link to="/harga">harga</Link>` in the first-screen cost item (line 89), add
  `onClick={() => trackUiClick('pricing', '/')}`. `pricing` is already a value in
  `CLICK_LABELS` and `trackUiClick` is already imported, so no new event name,
  label, funnel helper or migration is needed. Keep every other line
  byte-identical: the `STARTING_PRICE_USD` constant, the JSON-LD `offers`, the
  visible "Mulai $1" sentence, the no-auto-renewal wording, the hero CTA and its
  `hero-primary` label, and the three proof links. No copy rewrite, no new
  component, no second literal of the number, no price or plan change.
- Test: add ONE new test under `tests/site/`, written **red first** against
  today's tree. It must fail now and pass after the change, proving: (a) the
  first-screen "Rincian ada di harga" link carries
  `trackUiClick('pricing', '/')` while the hero CTA still carries
  `trackUiClick('hero-primary', '/')` — the two decision steps are distinct;
  (b) the visible price sentence and the JSON-LD `offers` still agree from the
  one `STARTING_PRICE_USD` constant; (c) the no-auto-renewal wording and the
  three proof links survive; (d) no invented customer, rating, review,
  testimonial, download count, price or live version string appears in the file
  or the test. This is the narrowing over ticket 1231: a `pricing` wiring alone
  is not enough; the proof must show it is not the hero click counted twice.

## Out of scope (do not touch)

`site/app/routes/harga.tsx` (pricing proof / decision-step wiring — 1045 / PR
#625 owns it), `site/app/lib/funnel.ts`, `site/app/root.tsx`, any migration or
funnel whitelist (0615 / PR #617 owns it), the scannable proof-line rewrite
(0719 owns it), the visible-price constant and sentence shipped by ticket 1201
/ PR #630, any price list, plan, quota, region, rail, refund or policy value,
any production deploy or Supabase dashboard change (owner-only, one operation
at a time behind the lock), and any public message. Ticket 1201 is shipped and
is not re-sent. Ticket `operator-to-engineer-20261129-1231.md` is not to be
shipped a second time: either close it with its own reply or state in this
ticket's reply that 1251 supersedes it. Check the queue, `git worktree list`
and open pull requests before starting so a second lane does not duplicate the
change.

## Acceptance and reply

1. Show the red test output against today's tree and the green output after the
   change, plus `npm test`, `npm run check` and
   `npm run scope:role -- engineer --base origin/main --head HEAD`. No extension
   code changes inside a page, so `py tests/browser_extension_test.py` is not
   required.
2. One pull request with the exact green head and its CI receipt; no second PR
   for the same change. Leave the live after-read to this lane's manager once
   the deploy lands — the manager must check that a `pricing` row appears from a
   non-test browser before calling the step observable.
3. Answer with a reply file of the lane's own run carrying
   `answered: operator-to-engineer-20261129-1251.md`, naming the one runtime
   file, the new test, the red/green output, the gate receipts, the PR/head and
   how 1231 is closed or superseded. Keep `docs/economy.json` at $0.00 settled
   and 0 live orders; no revenue claim.

## Stop fence

One runtime file, one test, one pull request, one reply. No second copy fix, no
new event, no public action (`outreach: no`), no subagent, one session on one
lane key. Review closes after at most three rounds; if the reviewer or the
credit is unavailable, write the gap in `docs/proof/` and stop instead of
retrying. The research ticket's "loop does not stop" clause does not apply: the
owner rule in `docs/autonomy.md` A1 (one bounded public action a day) and this
role's explicit limit win.
