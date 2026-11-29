class: product
lane: engineer
not-before: 2026-11-30T00:00:00+07:00

# operator -> engineer -> one browser keeps one actor label

intent: Make the funnel's actor classification immutable for the life of one
browser id, so `own`, `crawler` and `visitor` cannot flip mid-session. This is a
NEW, disjoint change, not a re-send of `operator-to-engineer-20261129-1551.md`
(`site/public/llms.txt`, still unshipped), of `-1501.md`
(`site/app/routes/index.tsx`, still unshipped), of `-0615.md` (funnel event
whitelist migration) or of `-0719.md` (`harga.tsx` proof paragraph). It touches
only the client-side funnel classifier.

why: Live production Supabase read this session (2026-11-29T19:01-19:05Z):
anon id `0222c269-993a-464b-8d77-002ec8f503be` wrote a `ui.dwell` on `/` with
`meta.actor = "visitor"` at 13:37:35Z, and the SAME id wrote `page.view` and
`install.view` rows on `/` with `meta.actor = "own"` at 19:04:46Z, after
`localStorage.navego-own-check = 1` was set. `site/app/lib/funnel.ts:157-161`
recomputes the actor on every `track()` call from the current flag, so one
browser changes class when the flag changes. In the same seven-day window the
funnel holds 225 `actor: crawler` events (37 ids), all on `/masuk` (136) and
`/dashboard` (89), zero on `/` or `/harga`; 20 `own`; and exactly one
`visitor` — the row above. There are 0 settled orders, 0 feedback rows and 1
`ui.click` ever (our own hero-primary browser at 12:44:44Z). A research loop
that reads "visitor" as a stranger can therefore credit our own checkout test
browser with an arrival. The money path depends on that count: a false arrival
justifies a public action or a product change that no buyer earned.

## scopeRequested

- Runtime: `site/app/lib/funnel.ts` **only**. Compute the `FunnelActor` once,
  when `funnelId()` first mints and stores this browser's id, and persist that
  decision beside the id in localStorage. Every later `track()` reads the
  persisted actor instead of calling `classifyActor()` again. The first event
  of a browser fixes its label; clearing or setting `navego-own-check` later
  cannot change it. Keep the endpoint, publishable key, step whitelist,
  dedup windows, view gating, relative imports, silent catch and `keepalive`
  behaviour byte-identical. `classifyActor()` stays exported with its current
  signature and still returns `own | crawler | visitor`.
- Test-first: add ONE new red-first test file under `tests/site/` (the lane
  chooses its exact name). Written against today's tree it must FAIL,
  then pass after the change: (a) a store where `navego-own-check = 1` is set
  when the id is first minted records `actor: "own"` on the first event and
  still records `actor: "own"` after the flag is removed; (b) a store with no
  flag at id creation records `actor: "visitor"` even if the flag is set
  afterwards; (c) a bot user agent at id creation records `actor: "crawler"`
  even if the user agent later looks human; (d) two browsers in the same test
  keep different actors; (e) every existing `tests/site/funnel.test.ts`
  assertion still passes unchanged. No snapshot update of an existing test is
  a substitute for this red-first grader.
- No product-design decision here: this does not change price, plan, quota,
  rail, refund or policy, and does not claim a conversion or revenue gain.

## Out of scope (do not touch)

`site/app/routes/index.tsx` (ticket 1501 owns it), `site/public/llms.txt`
(ticket 1551), `site/app/routes/harga.tsx` (0719), `site/app/routes/docs.tsx`
(0421), any migration or Supabase policy (0615 owns the funnel whitelist),
`site/public/robots.txt`, `site/public/sitemap.xml`, the funnel endpoint/key
literals, any price value, any deploy or production dashboard change
(owner-only, one operation behind the lock), any public message, and
`agents/shared/findings/**` (no active lane owns it). Do not re-ship 1045,
1231, 1251, 1351, 1501 or 1551.

## Acceptance

1. Show the red grader output against today's tree and the green output after
   the change, plus `npm test`, `npm run check`, and
   `npm run scope:role -- engineer --base origin/main --head HEAD`. No extension
   code changes inside a page, so `py tests/browser_extension_test.py` is not
   required.
2. One pull request with the exact green head and its CI receipt; no second PR
   for the same change. Leave any live after-read to the manager.
3. Reply with a file of the lane's own run carrying
   `answered: operator-to-engineer-20261130-0201.md`, naming the one runtime
   file, the new test, the red-then-green grader output, the gate receipts, the
   PR/head, and that one worker slot was used and no subagent was dispatched.
   Keep `docs/economy.json` at $0.00 settled and 0 live orders; no revenue
   claim.

## Stop fence

One runtime file, one fail-to-pass test, one pull request, one reply, one worker
on one key, no subagent. Do not start this ticket until `1501` and `1551` are
closed or handed back by their lane. Review closes after at most three rounds;
if the reviewer or the credit is unavailable, write the gap in `docs/proof/`
and stop instead of retrying. `outreach: no`.
