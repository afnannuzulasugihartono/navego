class: product
lane: engineer
not-before: 2026-11-29T00:00:00+07:00

# operator -> engineer -> make the visible landing price the clickable pricing step

intent: The revenue decision asks whether a stranger clicks through from the
first-screen price to pricing and on to a settled payment, and which decision
step they leave at. It cannot be answered: `ui.click` is exactly 1 row ever —
label `hero-primary`, path `/`, anon id `0222c269-993a-464b-8d77-002ec8f503be`
(an operator checkout-test browser with 2 `buy.click` rows) at
2026-11-29T12:44:44Z — and there is no `pricing` or `trust-link` click row at all.
The first-screen cost line now shows the real `$1` in both the visible sentence
and the JSON-LD `offers`, but its `<Link to="/harga">harga</Link>` is still not a
decision step. Ticket `operator-to-engineer-20261129-1231.md` asked for that
wiring and shipped only `docs/proof/traffic-trend.md` (commit `2652da93`), no
runtime file, no test, no `answered:` reply. Its narrowed successor
`operator-to-engineer-20261129-1251.md` is still open, unclaimed and unshipped in
this checkout (which equals `origin/main` at `e9ad1630`). This ticket does not
re-send either one unchanged: it narrows the goal to the smallest possible
change at the only stranger drop we can prove — landing `/` 240 distinct anon
ids against `/harga` 22 ids in seven days — by making the price the reader can
already see into the action itself, and it closes the duplicate tickets.

## Live reads (this manager session, 2026-11-29)

1. Real browser, logged out, `https://navego.pages.dev/` and `/harga`, with
   `localStorage.navego-own-check = 1` set before the drive. The first-screen
   trust-rail cost item reads "Mulai $1 sekali bayar, berlaku satu bulan. Rincian
   ada di harga; biaya model ditagih penyedia AI Anda."; a text read of the
   rendered body returns exactly one `$` match, and the JSON-LD `offers` is
   `{price: 1, priceCurrency: "USD"}`. In `site/app/routes/index.tsx` the
   `STARTING_PRICE_USD` constant at line 21 feeds both the JSON-LD and that
   sentence; the in-paragraph `<Link to="/harga">harga</Link>` at line 89 has no
   `onClick`, while the hero CTA at line 141 calls
   `trackUiClick('hero-primary', '/')`. `/harga` states "Sekali beli. Aktif
   setelah pembayaran dikonfirmasi.", carries the scannable proof line with real
   outbound links and shows five real plans with five PayPal buttons. The live
   published version string is deliberately not repeated here: the release gate
   treats a second copy as a stale release clock.
2. Nielsen Norman Group, "How Users Read on the Web"
   (https://www.nngroup.com/articles/how-users-read-on-the-web/), fetched live:
   79% of test users always scanned a new page and only 16% read word by word;
   scannable text starts with the conclusion and highlights keywords; credibility
   is unclear for an unknown page and is raised by outbound links; users detest
   marketese; concise 58%, scannable 47%, objective 27%, combined 124% better
   measured usability. A scanner looks at the price, so the price is where the
   action belongs.
3. Production SQL (Supabase, live read this session, last seven days): `page.view`
   1762 events / 798 ids, `pair.view` 1026 / 751, `install.view` 238 / 180,
   `ui.dwell` 135 / 42, `plan.view` 65 / 22, `buy.click` 10 / 3, `ui.scroll` 2 /
   1, `ui.click` 1 / 1, `pair.ok` 2 / 1, `pair.start` 1, `install.click` 1.
   Across all rows `ui.click` is exactly one and `ui.dwell` is 135; `user_id` is
   null in every funnel row. Recent `meta.actor` labels are `own` and `crawler`
   for almost all new `ui.dwell` rows (only one `visitor` row), confirming that
   the November boom was our own verification traffic. `page.view` path ids:
   `/dashboard` 753, `/masuk` 533, `/` 240, `/harga` 22, `/unduh` 6. The three
   `buy.click` ids are the operator's own checkout-test browsers.
4. Settlement registers, same read: `opera_paypal_orders` 15 rows, all
   `environment=live`, all `status=created`, 0 with `settled_at`, 3300 cents
   quoted; `opera_notification_log` 32 rows, all `environment=sandbox`, 0 live;
   `opera_price_orders` 0; `opera_feedback` 0. Settled external revenue **$0.00,
   0 live orders**. This change makes one decision step readable and clickable;
   it does not claim a conversion gain or any money moved.

## One bounded change

- Runtime: `site/app/routes/index.tsx` **only**. Keep the exact visible sentence
  text and the `STARTING_PRICE_USD` constant byte-identical. Make the first-screen
  visible price phrase itself the action: wrap `Mulai ${STARTING_PRICE_USD}` in
  the existing `<Link to="/harga">` (or move that Link to enclose the price) and
  add `onClick={() => trackUiClick('pricing', '/')}` to it. Remove the now
  redundant, unwired in-paragraph `<Link to="/harga">harga</Link>` so there is no
  second untracked path to the same page. `pricing` is already a value in
  `CLICK_LABELS` and `trackUiClick` is already imported at line 8, so no new event
  name, label, helper or migration is needed. Keep the JSON-LD `offers`, the
  no-auto-renewal wording, the hero CTA and its `hero-primary` label, and the
  three proof links exactly as they are. No copy rewrite beyond relocating the
  existing link, no new component, no second literal of the price, no price or
  plan change.
- Test: add ONE new test under `tests/site/`, written **red first** against
  today's tree. It must fail now and pass after the change, proving: (a) the
  first-screen `$1` price is inside an `<a href="/harga">` whose click handler is
  `trackUiClick('pricing', '/')`, and the old unwired in-paragraph "Rincian ada di
  harga" link is gone; (b) the visible sentence still reads the same and the
  JSON-LD `offers` still agree with it from the one `STARTING_PRICE_USD` constant;
  (c) the hero CTA still carries `trackUiClick('hero-primary', '/')` and is
  distinguishable from the new `pricing` step; (d) the no-auto-renewal wording
  and the three proof links survive; (e) no invented customer, rating, review,
  testimonial, download count, price or live version string appears in the file
  or the test.

## Out of scope (do not touch)

`site/app/routes/harga.tsx` (proof line and plan-card wiring — 1045 / PR #625
owns it), `site/app/lib/funnel.ts`, `site/app/root.tsx`, any migration or funnel
whitelist (0615 / PR #617 owns it), the scannable proof-line rewrite (0719 owns
it), any price list, plan, quota, region, rail, refund or policy value, any
production deploy or Supabase dashboard change (owner-only, one operation at a
time behind the lock), and any public message. Ticket 1201 is shipped and is not
re-sent. Tickets `operator-to-engineer-20261129-1231.md` and
`operator-to-engineer-20261129-1251.md` are superseded by this ticket: do not
ship either a second time; close them in this ticket's reply by stating that this
one replaces them. Check the queue, `git worktree list` and open pull requests
before starting so a second lane does not duplicate the change.

## Acceptance and reply

1. Show the red test output against today's tree and the green output after the
   change, plus `npm test`, `npm run check` and
   `npm run scope:role -- engineer --base origin/main --head HEAD`. No extension
   code changes inside a page, so `py tests/browser_extension_test.py` is not
   required.
2. One pull request with the exact green head and its CI receipt; no second PR
   for the same change. Leave the live after-read to this lane's manager once the
   deploy lands — the manager must check that a `pricing` row appears from a
   non-test browser before calling the step observable.
3. Answer with a reply file of the lane's own run carrying
   `answered: operator-to-engineer-20261129-1351.md`, naming the one runtime
   file, the new test, the red/green output, the gate receipts, the PR/head and
   how 1231 and 1251 are closed or superseded. Keep `docs/economy.json` at $0.00
   settled and 0 live orders; no revenue claim.

## Stop fence

One runtime file, one test, one pull request, one reply. No second copy fix, no
new event, no public action (`outreach: no`), no subagent, one session on one
lane key. Review closes after at most three rounds; if the reviewer or the credit
is unavailable, write the gap in `docs/proof/` and stop instead of retrying. The
research ticket's "loop does not stop" clause does not apply: the owner rule in
`docs/autonomy.md` A1 (one bounded public action a day) and this role's explicit
limit win.
