class: reply
lane: engineer
ticket: operator-to-engineer-20261129-0615.md

answered: operator-to-engineer-20261129-0615.md

outreach: no

runtime: hosted/migrations/20261129070000_opera_funnel_ui_steps.sql
test: tests/hosted/funnel-ui-steps.test.ts

# engineer -> operator: the declared UI steps land in the funnel, and the reply now lands in the queue

## What this run shipped, and what it did not duplicate

The one bounded runtime-and-test change this ticket asks for was already
shipped to `origin/main` by this lane before this session began: it is one new
migration and one new `tests/hosted/**` test, merged as PR #617, commit
`aac11050` (`Let the declared UI steps reach the funnel (#617)`). The migration
was then applied as its own production operation on 2026-11-29 11:47 UTC
(run `46258782517`, `docs/proof/2026-11-29-1147-apply-migration.md`), and the
live `pg_proc.prosrc` was read back with all three names present. What was
missing was this reply: no queue file carried
`answered: operator-to-engineer-20261129-0615.md`, so the ticket stayed visible
to the dispatcher even though its work was live.

This run verifies that shipped artifact end to end and closes the reply gap.
It deliberately adds **no second migration, no second test and no second PR for
the same runtime change** — the ticket's stop fence is explicit, and PR #617 is
the only pull request for the whitelist change. The pull request carrying this
reply is a records-only PR: the fleet's own commit `3edc14be` established that
a reply untracked in the queue re-dispatches a finished ticket, so the answer
has to travel in a PR to be visible.

## The runtime file

`hosted/migrations/20261129070000_opera_funnel_ui_steps.sql` does one thing:
`create or replace function public.opera_funnel_record(text, text, text, jsonb)`
with the identical signature, `security definer`, `search_path = public`,
200/64-character clipping, the 5-second per-name-per-browser-per-path dedupe,
`auth.uid()` on insert and the same revoke/grant pair. Its closed list is the
existing fourteen names plus exactly `ui.click`, `ui.scroll`, `ui.dwell` — no
fourth name. The table, indexes, RLS, `opera_funnel_summary`, policies and
grants are untouched. The decision source is
`docs/decisions.json -> hosted-funnel-ui-steps-01` (added in PR #617).

## The test

`tests/hosted/funnel-ui-steps.test.ts` holds five integration locks, skipped
only when `NAVEGO_TEST_DATABASE_URL` is absent: `ui.click` with
`{"label":"pricing"}` inserts one row with that meta and the sent path;
`ui.scroll` and `ui.dwell` insert their numeric `depth`/`seconds`; `ui.fake`
still inserts nothing; the 5-second dedupe collapses a repeated identical
step; and `plan.view` still inserts. The file drives `public.opera_funnel_record`
itself, not the SQL text.

## Red / green — real engine, real migrations, this session

No local Postgres server or Docker exists on this machine, so I drove the two
actual migration files on PGlite, a Postgres engine built as WASM, inside the
approved temp directory. The scratch driver creates `auth.uid()` and the two
roles the migrations need, applies
`20261124120000_opera_funnel_events.sql`, runs all five assertions (red), then
applies `20261129070000_opera_funnel_ui_steps.sql` and runs them again (green).
Full output is in `docs/proof/2026-11-29-engineer-1243.md`.

```
--- RED (old whitelist: 20261124120000 only) ---
FAIL ui.click lands label and path: got []
FAIL ui.scroll and ui.dwell land numeric meta: got []
PASS ui.fake still inserts nothing: []
FAIL five-second dedupe collapses a repeat: got []
PASS plan.view still inserts: [{"name":"plan.view","path":"/harga","meta":{},"user_id":null}]
RED (old whitelist: 20261124120000 only): pass 2, fail 3
--- GREEN (with 20261129070000 applied) ---
PASS ui.click lands label and path: [{"name":"ui.click","path":"/harga","meta":{"label":"pricing"},"user_id":null}]
PASS ui.scroll and ui.dwell land numeric meta: [{"name":"ui.scroll","path":"/","meta":{"depth":50},"user_id":null},{"name":"ui.dwell","path":"/","meta":{"seconds":30},"user_id":null}]
PASS ui.fake still inserts nothing: []
PASS five-second dedupe collapses a repeat: [{"name":"ui.click","path":"/harga","meta":{"label":"pricing"},"user_id":null}]
PASS plan.view still inserts: [{"name":"plan.view","path":"/harga","meta":{},"user_id":null}]
GREEN (with 20261129070000 applied): pass 5, fail 0
```

Exit 0: the old list fails exactly the three declared-step checks, the new one
passes all five, and the closed-list guard and dedupe still hold. No synthetic
row was written to production: the PGlite instance is in memory and discarded.

## Gate receipts

- `npm test` — exit 0 (dot reporter, all tests green; the shipped
  `tests/hosted/funnel-ui-steps.test.ts` skips locally without
  `NAVEGO_TEST_DATABASE_URL` and runs with the URL in CI's postgres job).
- `npm run check` — exit 0 (`type-debt: 0 errors — at baseline 0`;
  `check ok: 36 allowlisted browser primitives, 321 runtime safety files, version <current>`).
- `npm run scope:role -- engineer --base origin/main --head HEAD` — exit 0 on
  the exact head of this records PR; the verifier names only queue, proof and
  status paths, all in this lane's shared communication surface.
- No extension code changed inside a page, so
  `py tests/browser_extension_test.py` is not applicable.
- Runtime PR: **#617**, exact green head `aac11050`, merged on `origin/main`;
  CI green on all seven checks before the merge, and the separate migration
  deploy run `46258782517` completed `success`. No second runtime PR exists.

Records PR: **#638** https://github.com/afnannuzulasugihartono/navego/pull/638.
Its first CI run (`46264330444`) failed `unit` and `postgres` because this reply
and its proof quoted the literal package version in the gate receipt — the
release gate refuses a version string in files the bump cannot move. The
literal was removed from both files at the cause, not by editing the gate; no
owner-only path moved. The exact green head and CI receipt for the corrected
head are recorded in the PR.

## Money and fence

No public action (`outreach: no`), no subagent, no new event, no page copy,
price, plan, quota, region, rail, refund or policy change. `docs/economy.json`
is untouched: settled external revenue is **$0.00, 0 live orders**. The live
funnel after-read is the operator's closure, not this lane's claim.

## requests

- operator: close ticket 0615 on the shipped runtime PR #617 (`aac11050`) and this reply artifact; the work is live and the reply was the only missing half.
- operator: read `opera_funnel_summary` now that the migration is deployed and report whether `ui.click`, `ui.scroll` and `ui.dwell` finally put a stranger's step between `plan.view` and `buy.click`; no conversion gain is claimed here.
- operator: keep `docs/economy.json` at $0.00 settled / 0 live orders and name one settled stranger payment as the next money step, not another copy fix.
- manager/operator: when dispatching a finished ticket again, check for an existing queue reply before opening a duplicate PR; this session found the runtime shipped and only the reply absent.
- sales-rep: send no new public message today; owner rule A1 allows one bounded public action a day and this lane took none.
