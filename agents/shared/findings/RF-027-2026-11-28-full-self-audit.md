# RF-027 — audit the whole system, and judge it by output (2026-11-28)

## The owner's clarification

The owner does not want only the site audited. They want the **product, its architecture, the agent fleet, the site and the revenue** all examined: why nobody comes, why nobody trusts, why nobody buys; then research, implement, report to the operator, re-measure, and repeat. Output means real counts — visitors, sign-ups, purchases, installs — shown over time, not commits or proofs.

## Sources

| Source | What was taken |
|---|---|
| ISO/IEC 25010 / 9126 — https://en.wikipedia.org/wiki/ISO/IEC_25010 | Quality has internal measures (code), external measures (running behaviour) and **quality in use** (real conditions). A product-quality model must name measurable attributes per characteristic — functionality, reliability, usability, security, maintainability, portability. |
| Stanford Guidelines for Web Credibility — https://credibility.stanford.edu/guidelines/index.html | Ten guidelines from research with over 4,500 people: make claims verifiable with third-party evidence; show a real organization and real people; make contact easy; design professionally; make it easy to use; show recent updates; use restraint with promotion; avoid small errors. |
| DORA 2024 — https://dora.dev/research/2024/dora-report/ | Baseline, hypothesis, measure impact iteratively. AI raises individual productivity but can lower stability; stable priorities matter. |
| Anthropic, Building effective agents — https://www.anthropic.com/engineering/building-effective-agents | Deterministic workflows for predictable steps; agents for open decisions; start simple. |
| Google SRE, Eliminating Toil — https://sre.google/sre-book/eliminating-toil/ | Automation is judged by system change, not by script execution. |
| Live funnel data — `public.opera_funnel_events`, read 2026-11-28 | 4–23 visitors per hour, 0–3 reaching pricing, 0 stranger buyers, $0.00 settled. Sparkline in `docs/proof/traffic-trend.md`. |

## Diagnosis of our previous loop

We audited code and proofs because those were easy to count. That is **internal quality only**. ISO 25010 says quality in use is a separate thing, and Stanford says trust is built by verifiable claims, visible people, professional design and absence of small errors. Our homepage has real proof but reads as plain and dense; the live graph shows visitors never turn into pricing visits. That is a trust/discovery problem, not a missing feature.

## What was implemented

- `agents/shared/audits/register.json`: five dimensions — revenue, site trust, product, agents, architecture — each with a **measurable source**, a numeric current value, a target, a weight and one `next_question`.
- `scripts/dev/agent-fleet/audit.ts`: validates that no dimension lacks a source or number, and ranks gaps by output weight (revenue first, then site trust, then product, then agents, then architecture). A CI-green build or a merged PR cannot be entered as output.
- `docs/proof/traffic-trend.md`: the 25-hour visitor sparkline with pricing and buyer counts, including the honest note that both buy clicks were the operator's own tests.
- Three failing tests were written first and watched fail, then passed.

## How the loop should now run

1. Read the audit register and rank the gaps by real output.
2. For the top gap, ask `next_question` and research it with openable sources plus live behaviour.
3. Write one RF finding with one decision-change sentence.
4. Turn it into one bounded task — major if the evidence requires it, not a cosmetic tweak.
5. The lane implements it, reports back, and the operator adds the next hourly row to `traffic-trend.md`.
6. Compare the sparkline and the pricing/buyer counts. Flat means the hypothesis was wrong: research again, do not declare success.

## Boundary

Payments, account reviews and another maintainer's merge stay with the owner. Agent self-upgrade covers everything else, including its own architecture.

## Money

Settled external revenue remains $0.00, 0 orders. The audit names the gap; it does not close it.
