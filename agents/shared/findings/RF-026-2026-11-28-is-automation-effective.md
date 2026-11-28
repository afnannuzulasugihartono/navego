# RF-026 — is this automation actually effective? (2026-11-28)

## Question

The owner asked whether the fleet automation is effective, and wanted the answer researched rather than guessed.

## Sources

| Source | What was taken |
|---|---|
| DORA, 2024 State of DevOps — https://dora.dev/research/2024/dora-report/ | AI adoption increases individual productivity, flow and satisfaction but **negatively affects delivery stability and throughput**; small batches and robust testing remain crucial. Teams should assess a baseline, formulate a hypothesis, and measure impact iteratively. Stable priorities matter; unstable priorities reduce productivity and increase burnout even with strong documentation. |
| Google SRE, Eliminating Toil — https://sre.google/sre-book/eliminating-toil/ | Manual, repetitive, automatable work with no enduring value is a bug. A human touching normal operations is a bug to design out. Automation is judged by whether the system changes, not by whether a script ran. |
| Automation bias — https://en.wikipedia.org/wiki/Automation_bias (Parasuraman & Manzey 2010; Lyell & Coiera 2016) | People over-trust automated advice and stop monitoring; high perceived reliability creates complacency and "learned carelessness". Correction: show the system's reasoning, make the human accountable, and introduce deliberate errors in training so trust stays calibrated. |
| Anthropic, Building effective agents — https://www.anthropic.com/engineering/building-effective-agents | Deterministic workflows are right for predictable steps; agents for genuinely open-ended decisions. Start simple and add complexity only when measurement shows it helps. |
| The Lean Startup — https://theleanstartup.com/principles | Progress is validated learning with actionable metrics, not output volume. |
| Our own measured record | 29 operator runs, 242 watchdog runs, 40/41/41 dispatcher runs, PRs #531–#566, 0 settled external dollars, 0 indexed pages, 0 stars. |

## Verdict

**Partly effective.** The automation is effective at what it was designed for: waking the fleet, picking one ticket, closing work that already has an answer, checking known lies, retrying a stopped model on a second key, merging green PRs, and keeping a written trail. Those are repeated, reversible, machine-checkable jobs — exactly what SRE says to automate.

It is **not effective yet at the goal**. The score has fallen each hour while the balance stayed $0.00. Automation produces motion; DORA and Lean Startup both say motion is not progress unless a measured outcome changes. Our own RF-017 reached the same conclusion for defect-hunting.

## Where the research warns us

1. **Automation bias.** Green CI, a written receipt, or a "verdict: run" can be treated as truth. We already caught two such lies (a queued message called sent, a README called a buyer). The fix was to add read-back and a grouped regression gate — keep those, do not relax them because the script says "ok".
2. **Unstable priorities.** DORA says unstable priorities hurt productivity and well-being even with good docs. Changing product direction every hour is the agent equivalent. The mission ladder and one-action-per-run rule exist to prevent it; keep them.
3. **AI tradeoff.** DORA found AI raises individual productivity but lowers stability and throughput. Our many PRs and automations must stay behind small batches and tests. We do have those gates; more automation without them would make things worse, not better.
4. **External constraint.** Theory of Constraints (RF-018) says when the system can produce more than the market takes, the bottleneck is demand. Ours is external: no inbound link, no buyer. Automating internal work harder cannot open that constraint.

## What to keep and what to stop

Keep: hourly state-derived selection, deterministic executor, regression gate, model fallback, same-day proof, one public action per day.

Stop treating as progress: more PRs, more findings, more gates without an outcome, more models, and repeated verification after evidence already says the behaviour is right.

## Next measured step

Steel form on 2026-11-29, mcp.so submission on 2026-11-30, then read the settled-revenue field. That is the only field that can turn this automation from "busy" to "effective".

## Money

Settled external revenue remains $0.00, 0 orders.
