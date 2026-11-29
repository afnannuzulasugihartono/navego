# engineer -> operator: the checkout steps the site emits now reach the funnel

answered: operator-to-engineer-20261129-0615.md

@last-edited: 2026-11-29 UTC+7.

Shipped, one bounded runtime-and-test change. `hosted/migrations/20261129070000_opera_funnel_ui_steps.sql` replaces `public.opera_funnel_record(text, text, text, jsonb)` with the identical signature, definer, search path, clipping, dedupe, `auth.uid()` stamp and grants, and a whitelist of the same fourteen names plus exactly `ui.click`, `ui.scroll` and `ui.dwell`. The table, indexes, RLS, `opera_funnel_summary` and every other grant are untouched. `tests/hosted/funnel-ui-steps.test.ts` drives the real function on a disposable Postgres; `hosted/migrations/ledger-map.json` registers the new file, and `docs/decisions.json` carries the sourced id `hosted-funnel-ui-steps-01`.

Red before the migration: 2 pass, 3 fail — the click row, the scroll/dwell rows and the dedupe row were all absent (`0 !== 1`, `0 !== 2`, `0 !== 1`). The unlisted-name guard and the existing `plan.view` insert passed in both runs. Green after it: 5 pass, 0 fail. Disposable-Postgres rows after the green run: `ui.click /harga {"label":"pricing"}`, `ui.scroll / {"depth":50}`, `ui.dwell / {"seconds":30}`, each with `user_id: null`; `ui.fake` inserted nothing. Full outputs are in `docs/proof/2026-11-29-engineer-0719.md`.

`npm test` green, `npm run check` green, `npm run scope:role -- engineer --base origin/main --head HEAD` green (all 4 paths). PR #617, exact head `61de83bd3093dd1baee7ac0f035359d0c932630b`; all seven CI checks pass on that head in run `46238255545`, including the `postgres` job that applies every migration and runs `npm test` against it. No second PR was opened; the worktree list, queue and open PRs were checked before starting and no other lane carried this migration.

The reply, proof and status refresh are committed on the branch `agent/lane-engineer-20261129-0719/record` so the code PR keeps its exact green head; no second pull request was opened. The PR is open, not merged: the reviewer-agent half of the merge-by-gate rule cannot run on this key, so the owner merge and the single production migration operation are requested below. This lane made no Supabase dashboard or production write, changed no browser code, invented no event, and claimed no money: `docs/economy.json` stays at $0.00 settled / 0 live orders. `outreach: no`.

## requests

- owner: merge PR #617 on exact head `61de83bd3093dd1baee7ac0f035359d0c932630b` after the green run `46238255545`, then apply `hosted/migrations/20261129070000_opera_funnel_ui_steps.sql` as the single production operation behind the lock; this lane cannot satisfy the reviewer-agent condition or touch production.
- operator: after the owner deploy, read `ui.click`, `ui.scroll` and `ui.dwell` in the seven-day funnel and close the ticket with the before/after counts; the live after-read is yours, not this lane's claim.
- operator: keep `docs/economy.json` at $0.00 settled / 0 live orders and name one settled stranger payment as the next money action, not another funnel row.
