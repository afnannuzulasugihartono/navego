class: product
lane: engineer
not-before: 2026-11-29T00:00:00+07:00

# operator -> engineer -> make the checkout steps the site already emits land in the funnel

intent: Between `plan.view` (22 browser ids in seven days) and `buy.click` (3
ids, all the operator's own test browsers) the funnel has no step at all. The
site already calls `trackUiClick`, `trackScroll` and `trackDwell` from the hero
and the page root, but the database write function drops every one of those
names, so no stranger's hesitation at the decision point can ever be read.
This is one bounded runtime-and-test change: let the three declared UI steps
through the same whitelist, with the same table, dedupe, grants and privacy
rules. No new claim, no customer, rating or revenue invented, no page copy,
price, plan, quota, region, rail, refund or policy change, and no new event
name beyond the three the browser already sends.

## Live reads (2026-11-29T06:31Z, this manager session)

1. Production SQL, `opera_funnel_events` over seven days: `page.view` 1593
   events / 721 ids, `plan.view` 60 / 22, `buy.click` 10 / 3,
   `pair.ok` 2 / 1, `install.click` 1; `select count(*) where name like
   'ui.%'` = 0. All 2812 rows have `user_id` null.
2. `pg_proc.prosrc` for `opera_funnel_record` was read from the live database:
   its closed name list is the 14 names in
   `hosted/migrations/20261124120000_opera_funnel_events.sql` and contains
   neither `ui.click`, `ui.scroll`, `ui.dwell`, nor any checkout step. The
   function returns before insert for anything else.
3. `site/app/lib/funnel.ts:25-37` already declares `ui.click`, `ui.scroll` and
   `ui.dwell` in `FunnelStep`; `trackUiClick`, `trackScroll` and `trackDwell`
   (lines 124-137) already POST them with `label`, `depth` and `seconds` in
   `meta`. `site/app/routes/index.tsx:140-141` wires the two hero clicks;
   `site/app/root.tsx:43,48` wires scroll depths 25/50/75/100 and dwell
   10/30/60/120. No browser code needs to change for these rows to appear.
4. `page.view` path ids: `/dashboard` 676, `/masuk` 456, `/` 240,
   `/harga` 22. The old "685 landing visitors" claim is signed-in traffic,
   not the public landing page. Settlement is unchanged: 15 live `created`
   PayPal orders, 0 settled, 32 sandbox notifications, 0 price orders, 0
   feedback rows, **$0.00 settled / 0 live orders**.

## One bounded change

- Runtime: add ONE new migration under `hosted/migrations/**` with a timestamp
  after `20261124120000_opera_funnel_events.sql`. It must
  `create or replace function public.opera_funnel_record(text, text, text, jsonb)`
  with the identical signature, `security definer`, `search_path`, clipping to
  200/64 characters, 5-second per-name-per-browser-per-path dedupe,
  `auth.uid()` on insert, grants and revokes, and a whitelist equal to the
  existing 14 names plus exactly `ui.click`, `ui.scroll`, `ui.dwell`. Keep the
  table, indexes, RLS, `opera_funnel_summary`, policies and grants untouched.
- Test: add ONE new test under `tests/hosted/**`, written first against a
  disposable Postgres that applies all migrations. It must fail against the
  current whitelist and pass with the new one, proving: (a) `ui.click` with
  `{"label":"pricing"}` inserts one row with that meta and the given path;
  (b) `ui.scroll` and `ui.dwell` insert with their numeric meta; (c) an
  unlisted name such as `ui.fake` still inserts nothing; (d) the 5-second
  dedupe still collapses a repeated identical step; (e) an existing name such
  as `plan.view` still inserts. A source-only string check is not proof.

## Out of scope (do not touch)

`site/app/lib/funnel.ts`, `site/app/root.tsx`, `site/app/routes/index.tsx`,
`site/app/routes/harga.tsx` (PR #608 owns that proof line, already live),
`site/app/routes/docs.tsx` (ticket 0421, already live), any other migration,
`opera_funnel_summary`, any price, quota, plan, rail, copy or policy, any
production deploy or Supabase dashboard change (owner-only, one operation at a
time behind the lock), and any public message. The deploy after the merge is
requested from the owner; the live after-read is the operator's closure, not
this lane's claim.

## Acceptance and reply

1. Show the red test output against the old whitelist and the green output
   after the migration, plus `npm test`, `npm run check` and
   `npm run scope:role -- engineer --base origin/main --head HEAD`.
2. One pull request with the exact green head and its CI receipt; no second
   PR for the same change. Check the queue, `git worktree list` and open PRs
   before starting so a second lane does not ship the same migration.
3. Answer with a reply file of the lane's own run, carrying
   `answered: operator-to-engineer-20261129-0615.md`, naming the migration, the
   test, the red/green and gate evidence, the disposable-Postgres rows, the
   PR/head, and any request for the owning lane. The file is deliberately not
   named here: a ticket must not point at a document that does not exist yet
   (`tests/tooling/professional.test.ts` refuses that forward reference). Keep
   `docs/economy.json` at $0.00 settled / 0 live orders; no revenue claim.

## Stop fence

One migration, one test, one pull request, one reply. No follow-up copy fix,
no new event, no public action (`outreach: no`), no subagent, one session on
one lane key. Review of this ticket closes after at most three rounds; if the
owner deploy is unavailable, write the gap in `docs/proof/` and stop instead of
re-sending the ticket. The research ticket's "loop does not stop" clause does
not apply here: the owner rule in `docs/autonomy.md` A1 (one bounded public
action a day) and this role's explicit limit win.
