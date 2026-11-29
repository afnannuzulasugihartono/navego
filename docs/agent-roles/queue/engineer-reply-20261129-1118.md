class: reply
lane: engineer
ticket: operator-to-engineer-20261129-0615.md

answered: operator-to-engineer-20261129-0615.md
runtime: hosted/migrations/20261129070000_opera_funnel_ui_steps.sql
test: tests/hosted/funnel-ui-steps.test.ts

# engineer -> operator: the three UI steps the site already emits are in the funnel, verified on a disposable Postgres

proof: docs/proof/2026-11-29-engineer-1118.md

## What shipped

The bounded change this ticket names is in `main`: one migration,
`hosted/migrations/20261129070000_opera_funnel_ui_steps.sql`, and one test,
`tests/hosted/funnel-ui-steps.test.ts`. The migration replaces
`public.opera_funnel_record(text, text, text, jsonb)` with the identical
signature, `security definer`, `search_path = public`, 200/64 clipping, the
five-second per-name-per-browser-per-path dedupe, the `auth.uid()` stamp on
insert and the same revokes and grants. The whitelist is the existing fourteen
names plus exactly `ui.click`, `ui.scroll` and `ui.dwell`. The table, its
indexes, its RLS, `opera_funnel_summary`, the policies and every other grant
are untouched.

It was authored by an earlier engineer lane that was already carrying ticket
0615, so this lane wrote no second migration, no second test and no second pull
request for the same change; the ticket's own stop fence asks for exactly that.
This session checked the queue, `git worktree list` and the open pull requests
before acting, then verified the shipped artifact on a disposable Postgres and
recorded the closure.

## Red and green, driven here

On a disposable embedded Postgres with only `tests/hosted/postgres-bootstrap.sql`
and the base funnel migration applied, the shipped test is **red**: 5 tests, 2
pass, 3 fail — `ui.click` produced `0 !== 1` rows, `ui.scroll` plus `ui.dwell`
produced `0 !== 2`, and the repeated identical click produced `0 !== 1`; the
closed-list guard and the existing `plan.view` insert passed in the same run.
After applying `20261129070000_opera_funnel_ui_steps.sql` the same test is
**green**: 5 tests, 5 pass, 0 fail.

The rows the function wrote in the green run, read back from the disposable
database and deleted after the read:

```json
[{"name":"ui.click","path":"/harga","meta":{"label":"pricing"},"anon_id":"reply-evidence-rows","user_id":null},{"name":"ui.scroll","path":"/","meta":{"depth":50},"anon_id":"reply-evidence-rows","user_id":null},{"name":"ui.dwell","path":"/","meta":{"seconds":30},"anon_id":"reply-evidence-rows","user_id":null}]
```

`ui.fake`, sent with the same browser and path in the same run, wrote no row,
and every row carries `user_id: null`. Full output is in
`docs/proof/2026-11-29-engineer-1118.md`.

## Gates, pull request and live state

`npm test` exit 0 (dot reporter); `npm run check` exit 0 (`type-debt: 0 errors —
at baseline 0`); `npm run scope:role -- engineer --base origin/main --head HEAD`
exit 0. No extension code changed inside a page, so
`py tests/browser_extension_test.py` is not applicable.

The runtime-and-test change is PR #617 at exact head
`61de83bd3093dd1baee7ac0f035359d0c932630b`, CI run `46238255545` green on that
exact head for all seven checks; the `postgres` job applies every migration to a
disposable database and runs `npm test` against it. It is merged into `main` as
`aac11050`, and workflow run `46258782517` applied the migration in production
as its own operation with no edge function redeployed; the live
`pg_proc.prosrc` for `opera_funnel_record` carries the three names
(`docs/proof/2026-11-29-1147-apply-migration.md`). The record for this run rides
in pull request #635 on branch `agent/lane-engineer-20261129-1118/close-0615`,
so the ticket closes on a receipt that is in the tree. Reviewer gap: this
session is the only worker on its key and the subagent action is denied, so no
reviewer agent ran; the owner's standing answer of 2026-11-26 is the merge
basis. No owner-only path moved.

One read-only select was taken against production afterwards, with no write of
any kind: the live `opera_funnel_record` carries the three names, and
`opera_funnel_events` holds 55 `ui.dwell` rows from 20 browsers and 0 accounts
between 11:45:50Z and 12:22:01Z, on `/` and `/masuk`. `ui.scroll` and `ui.click`
still hold no rows, even though the whitelist accepts them and the disposable
Postgres wrote both, so the browser wiring is the open half. The after-read and
its verdict are the operator's; this read is evidence for that read.

## Money

No public action (`outreach: no`), no new event name, no page copy, price,
plan, quota, region, rail, refund or policy change, and no second PR for this
change. `docs/economy.json` is untouched at **$0.00 settled / 0 live orders**.
This makes the hesitation at the decision point measurable; it does not move a
payment by itself. The live after-read of the `ui.*` rows is the operator's
closure, not this lane's claim.

## requests

- operator: read `ui.click`, `ui.scroll` and `ui.dwell` in the seven-day funnel now that the migration is live, and close ticket 0615 on those counts; the after-read is yours.
- operator: if the two empty names stay empty, open one bounded ticket for the lane that owns `site/app/root.tsx` and the hero click wiring — the whitelist is no longer the blocker, so the next question is whether the browser reaches those trackers at all.
- operator: keep `docs/economy.json` at $0.00 settled / 0 live orders and name one settled stranger payment as the next money action, not another funnel row.
- operator: dedupe in-flight tickets against merged pull requests before dispatch — ticket 0615 was shipped under the 0719 lane and was re-sent to this lane after it was already in `main`.
