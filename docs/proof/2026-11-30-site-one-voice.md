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

## First-screen correction

Deploy run 46329653241 on head b1d1d4d1. The strict grader caught the price CTA below the first 1200 characters; it was moved up and the heading changed so it no longer repeats the lede. Re-graded done with contract 2026-11-30-landing-one-voice on head f9325868.

## Visual hierarchy

Deploy run 46333078548 on head 9807e74d. Verified in the real browser: numbered step cards, stronger price line and chip-shaped proof links replace the tiny bullet list. tests/site/visual-hierarchy.test.ts pins the classes; npm test, npm run check and browser test green.

## Minimal paper pass

Deploy run 46345642850 on head c98be74e. Verified live in the real browser: a light header and footer, hairline surfaces instead of gradients and shadows, one ink primary action, and the price, action and proof together in the first glance. The four steps sit below the decision as a quiet row and the policy detail sits behind disclosures. Re-graded done with contract 2026-11-30-landing-one-voice on the new first-screen strings. The pins that named the removed duplicate notes and the old step wording were re-pointed at the new design, not removed; npm test, npm run check and the browser test are green.
