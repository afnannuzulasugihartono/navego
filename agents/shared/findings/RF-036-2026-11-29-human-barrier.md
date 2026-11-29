# RF-036 — fix the person's hesitation, not only the mechanism (2026-11-29)

## Owner point

Every human action is tied to psychology. A visitor who does not buy may be confused or may not trust the site; repairing code is not the same as repairing that hesitation.

## Sources

| Source | Finding |
|---|---|
| Stanford Guidelines for Web Credibility — https://credibility.stanford.edu/guidelines/index.html | Based on research with over 4,500 people: make claims verifiable, show a real organisation and real people, make contact easy, look professional, keep the site easy to use, show recent updates, use restraint with promotion, avoid small errors. |
| Nielsen Norman Group, How Users Read on the Web — https://www.nngroup.com/articles/how-users-read-on-the-web/ | 79% scan, 16% read word by word. Objective, concise, scannable language improved usability far more than promotional writing; exaggerated claims impose cognitive burden. |
| Cognitive load theory (Sweller; summary at https://en.wikipedia.org/wiki/Cognitive_load) | Working memory is limited; extraneous load comes from how information is presented, and heavy load causes errors and interferes with task completion. Reducing that load is a design decision, not a copy tweak. |
| Miller, The Magical Number Seven — https://en.wikipedia.org/wiki/Cognitive_load (history section) | A person holds only a small number of chunks at once; too many choices or claims at the purchase moment overload them. |
| Our own copy standard — `agents/shared/copy-standards.md` | No begging, no invented urgency, no fake social proof. Persuasion must come from verifiable proof, not manipulation. |

## Implemented

- `research-gate.ts` now requires a `barrier:` field with one of eight human obstacles: `distrust`, `confusion`, `cognitive_load`, `risk`, `no_proof`, `social_proof`, `habit`, `price_uncertainty`. A ticket that only fixes a mechanism is refused.
- `growth-loop.ts` and `growth.ts` put a placeholder `barrier: distrust` on generated tickets and require the model to replace it with the measured obstacle and explain why a person would hesitate.
- The research ticket template carries the same rule.
- Four failing tests were written first and watched fail; full suite green, `npm test` and `npm run check` exit 0.

## Boundary

The gate checks that a barrier is named. It does not judge whether the diagnosis is true — that remains the model's research and the reviewer's gap. No fake urgency, testimonial, or invented customer is allowed by the copy standard.

## Money

Settled external revenue remains $0.00, 0 orders. Fixing hesitation may help; it is not a sale by itself.
