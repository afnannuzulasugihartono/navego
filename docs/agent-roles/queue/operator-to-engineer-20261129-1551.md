class: product
lane: engineer
not-before: 2026-11-29T00:00:00+07:00

# operator -> engineer -> publish the real price on the agent-facing discovery surface

intent: One bounded, test-pinned change that puts the real $1 one-month price and the
pricing URL in front of the reader who discovers Navego through its agent-facing
`llms.txt`. The measured barrier is `distrust` and the measured adoption failure is
`no_distribution`: a working, priced, provable product is still unused because no
buyer is put in front of it, and the one machine-readable surface an AI agent or a
directory reads names no price at all. This is a NEW, disjoint change, not a fourth
re-send of `operator-to-engineer-20261129-1501.md`, which owns
`site/app/routes/index.tsx`, nor of `-0719.md` (`/harga` proof paragraph), `-0615.md`
(funnel whitelist) or `-0421.md` (`docs.tsx`). Check the queue, `git worktree list`
and open pull requests before starting so the single worker does not duplicate a
change already in flight.

## Live reads behind this ticket (this manager session, 2026-11-29)

- Real browser on `https://navego.pages.dev/` (HTTP 200), with
  `localStorage.navego-own-check = 1` set before the drive, so every event this
  visit writes is labelled `own` and never counted as a stranger. The first-screen
  trust rail reads "Mulai $1 sekali bayar, berlaku satu bulan. Rincian ada di harga;
  biaya model ditagih penyedia AI Anda." and the JSON-LD `offers` is
  `{price: 1, priceCurrency: "USD"}`: `price_uncertainty` is resolved on the page.
- Live `https://navego.pages.dev/llms.txt` fetched this session: it describes the
  product, the one command, the 40 tools and the five driven runs, but contains
  **no dollar amount and no `/harga` URL**. The reader the acquisition division
  targets (an AI-agent operator) is told how to install and what the tools do, and
  is never told what the product costs or where the price is.
- Nielsen Norman Group, "How Users Read on the Web"
  (https://www.nngroup.com/articles/how-users-read-on-the-web/), fetched live: 79%
  scan / 16% read word by word; credibility is unclear for an unknown page and is
  raised by outbound links; marketese is detested; concise 58%, scannable 47%,
  objective 27%, combined 124% better measured usability. A scanner wants the
  conclusion first: the price belongs on the surface a scanner reads.
- Production Supabase, last seven days: `page.view` 1786 rows / 809 distinct ids,
  `pair.view` 1043 / 762, `plan.view` 65 / 22, `buy.click` 10 / 3, `ui.click` 1 / 1,
  `ui.dwell` 174 / 53. The one `ui.click` is label `hero-primary`, anon
  `0222c269-993a-464b-8d77-002ec8f503be`, at 2026-11-29T12:44:44Z — one of the
  operator's own checkout-test browsers. There is **no** `pricing` or `trust-link`
  click row. `page.view` path ids are `/dashboard` 764, `/masuk` 544, `/` 240,
  `/harga` 22, `/unduh` 6: the traffic boom is our own signed-in loop.
  `opera_paypal_orders` is 15 live rows, 0 with `settled_at`, 0 settled cents;
  `opera_price_orders` 0; `opera_feedback` 0; live notification rows 0.
  Settled external revenue is **$0.00, 0 live orders**. The one provable stranger
  drop stays landing → price (240 → 22). This change makes the price legible on
  the discovery surface; it does not claim a conversion gain or any money moved.

## One bounded change

- Runtime: `site/public/llms.txt` **only**. Add one short `## Price` section near
  the top, after the Site / Source / Package block, stating in objective words the
  real starting price already live on `/` and `/harga`: USD 1 for one month, one
  payment, no auto-renewal, with the real pricing URL
  `https://navego.pages.dev/harga`. Keep every existing section byte-identical
  (one command, what it does / does not, measured-not-claimed, docs for agents,
  ground rules). No new claim, no invented customer, rating, review, testimonial,
  download count, price or live version string; no second price value; no edit to
  `index.tsx`, `harga.tsx`, `docs.tsx`, `funnel.ts`, `robots.txt`, `sitemap.xml`,
  any migration or any funnel whitelist; no price, plan, quota, region, rail,
  refund or policy change; no public message. This file is a served public artifact
  (`https://navego.pages.dev/llms.txt`), not a prose-only note.
- Test: add ONE new test under `tests/site/`, written **red first** against today's
  tree, that grades the served artifact rather than prose. It must fail now and
  pass after the change: (a) today's `llms.txt` has no price line and no `/harga`
  URL, so the assertion fails; (b) after the change it asserts the file states the
  USD 1 one-month starting price and carries the exact
  `https://navego.pages.dev/harga` URL; (c) it asserts no invented testimonial,
  rating, review, customer count, second price value or live version string
  appears; (d) it asserts the existing sections are still present, so the change
  cannot replace the document rather than add one section. No snapshot update of
  an existing test is a substitute for this red-first grader.

## Out of scope (do not touch)

`site/app/routes/index.tsx` (ticket 1501 owns it), `site/app/routes/harga.tsx`
(0719 owns the proof paragraph), `site/app/routes/docs.tsx` (0421), `site/app/lib/funnel.ts`
and any migration or funnel whitelist (0615), `site/public/robots.txt` and
`site/public/sitemap.xml`, any price list, plan, quota, region, rail, refund or
policy value, any production deploy or Supabase dashboard change (owner-only, one
operation at a time behind the lock), any public message, and
`agents/shared/findings/**` (owned by no active lane). Do not re-ship ticket 1201
or the already-landed price-page changes. If a live `pricing` `ui.click` from a
non-test browser appears, leave the after-read to the manager; a green test alone
is not that read.

## Acceptance and reply

1. Show the red grader output against today's tree and the green output after the
   change, plus `npm test`, `npm run check` and
   `npm run scope:role -- engineer --base origin/main --head HEAD`. No extension
   code changes inside a page, so `py tests/browser_extension_test.py` is not
   required.
2. One pull request with the exact green head and its CI receipt; no second PR
   for the same change. Leave the live after-read to the manager.
3. Answer with a reply file of the lane's own run carrying
   `answered: operator-to-engineer-20261129-1551.md`, naming the one runtime file,
   the new test, the red/green grader output, the gate receipts, the PR/head, and
   that only one worker slot was used. Keep `docs/economy.json` at $0.00 settled
   and 0 live orders; no revenue claim.

## Stop fence

One served runtime file, one fail-to-pass test, one pull request, one reply, one
worker on one key, no subagent. Outreach is `no`. Review closes after at most three
rounds; if the reviewer or the credit is unavailable, write the gap in
`docs/proof/` and stop instead of retrying. The research ticket's "loop does not
stop" clause does not apply: the owner's one-action-per-day rule and this role's
explicit limit win.
