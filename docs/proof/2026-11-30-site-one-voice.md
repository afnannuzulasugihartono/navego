# Site one-voice redesign — 2026-11-30

Deploy run `46327046835` on main head `fe714f08`. Live grading through the one-worker harness:

| contract | surface | gate |
|---|---|---|
| 2026-11-30-landing-one-voice | website | done |
| 2026-11-30-login-one-action | website | done |
| 2026-11-30-pricing-one-voice | website | done |
| 2026-11-30-dashboard-app-shell | shared-core | done |

One canonical copy source at `site/app/data/copy.ts`; landing, login, pricing, feature, guide, article and dashboard routes import it instead of restating it. The landing grader failed before deploy and passed after, so the change was verified on the real artifact.

`npm test`, `npm run check`, browser extension test: green. Settled revenue remains $0.00 with 0 live orders; no public action was taken.
