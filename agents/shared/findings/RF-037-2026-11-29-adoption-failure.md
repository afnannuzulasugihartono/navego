# RF-037 — why a new venture is never adopted (2026-11-29)

## Question

What makes a new business fail to grow, fail to become popular, or simply go unused?

## Sources

| Source | Finding |
|---|---|
| CB Insights, The top 9 reasons startups fail — https://www.cbinsights.com/research/startup-failure-reasons-top/ | 431 VC-backed shutdowns since 2023. 70% cite capital running out, but the root causes are poor product-market fit (43%), bad timing (29%) and unsustainable unit economics (19%). Warning signs before death: health score declined in 72%, partnership activity fell 44%, two-thirds shrank headcount. Money is the final cause, not the first. |
| Diffusion of innovations (Rogers) — https://en.wikipedia.org/wiki/Diffusion_of_innovations | Adoption depends on relative advantage, compatibility, complexity, trialability and observability, and passes through distinct adopter categories. A product can be good and still fail to cross to the next group. |
| Technology acceptance model (Davis; TAM2/UTAUT) — https://en.wikipedia.org/wiki/Technology_acceptance_model | Perceived usefulness and perceived ease of use drive intention; result demonstrability and social influence matter. A critical review found TAM+TAM2 explain only about 40% of use, so they are diagnostics, not a full theory. |
| Lean Startup — https://theleanstartup.com/principles | Build–measure–learn; validated learning is the unit of progress. |
| Stanford credibility and NN/G scanning — already in RF-036 | Trust and cognitive load decide whether a person stays long enough to try. |

## Applied to Navego

Measured now: 0 settled external dollars; only 2 stranger pricing browsers in 24 hours; no inbound link from the listing PR; mcp.so requires $39; no stranger first result; no feedback. The plausible causes are not "the code is broken": **no distribution**, **no proven market need**, **no observable result for a stranger**, and **unproven unit economics** at $1/month. Bad timing is possible but unmeasured. This finding does not declare which one is true.

## Implemented

- `research-gate.ts` now requires an `adoption:` field with one of nine measured failure modes: `no_market_need`, `bad_timing`, `unit_economics`, `no_distribution`, `low_usefulness`, `low_ease_of_use`, `low_trialability`, `low_observability`, `social_proof_gap`. A ticket that fixes only a mechanism is refused.
- Generated tickets carry `adoption: no_distribution` as a placeholder that the model must replace with the measured cause.
- Research ticket template and operator runbook carry the same rule.

Two failing tests were written first and watched fail; 24 gate/growth tests pass; `npm test` and `npm run check` green.

## Boundary

Gate checks that a failure mode is named, not that it is correct. No invented customer, testimonial or urgency may be used to make adoption look real.

## Money

Settled external revenue remains $0.00, 0 orders. Naming the adoption failure is not adoption.
