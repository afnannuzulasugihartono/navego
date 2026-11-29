# Apply migration — 2026-11-29 11:47 UTC

- Workflow run: `46258782517` (`deploy-functions.yml`), dispatched with `functions=""` and `migrations=20261129070000_opera_funnel_ui_steps.sql` so no edge function was redeployed.
- Reason: admit the site's already-declared `ui.click`, `ui.scroll` and `ui.dwell` steps into the closed whitelist in `public.opera_funnel_record`; the migration landed on main in `aac11050` after PR #617 was green on all seven checks.
- Outcome: run completed `success`.
- Live verification: `pg_proc.prosrc` for `opera_funnel_record` contains `ui.click` at byte 325, `ui.scroll` at 337 and `ui.dwell` at 350. No synthetic event was inserted, so the production funnel was not polluted.
- One production operation at a time: the site deploy of run `46257382707` had completed before this was dispatched; the next site deploy is dispatched only after this run finished.
