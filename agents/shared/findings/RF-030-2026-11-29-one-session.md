# RF-030 — should the whole fleet stay in one session? (2026-11-29)

## Question

The owner asked whether everything could stay in one session so new worker sessions stop appearing, and what research says is best.

## Sources

| Source | Finding |
|---|---|
| Liu et al., Lost in the Middle (https://arxiv.org/abs/2307.03172, TACL 2023) | Models use information best at the beginning or end of a long context and degrade significantly when the relevant fact is in the middle, even for long-context models. A single session that carries every ticket, proof and decision accumulates exactly this kind of middle. |
| METR, Measuring AI Ability to Complete Long Software Tasks (https://metr.org/blog/2025-03-19-measuring-ai-ability-to-complete-long-tasks/) | Success drops with human task length: near 100% on very short tasks, under 10% on multi-hour tasks. Long tasks fail structurally; cutting them into short verified steps works better than a longer prompt. |
| Anthropic, Building effective agents (https://www.anthropic.com/engineering/building-effective-agents) | The most successful implementations use simple composable patterns. Give each step ground truth from the environment, checkpoints and iteration limits. Orchestrator-workers are for tasks whose subtasks cannot be predefined. |
| Microsoft, AI Agent Orchestration Patterns (https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns) | Use the lowest complexity that works. A supervisor is justified when work is split across specialised roles; concurrency is wrong under quota limits. |
| Google SRE, Eliminating Toil (https://sre.google/sre-book/eliminating-toil/) | A human touching the system during normal operation is a bug to design out. In our case that means the manager hands off, it does not copy work by hand. |
| Our own measured constraint | One credential, 40 rpm, subagent denied in generated role files. Two sessions on one key multiply requests and end in 429; that is why worker sessions are separate. |

## Verdict

**Technically yes, practically no.** One session can be forced by disabling handoff and making the manager do product work in this conversation. The cost is measurable: growing context with the relevant fact in the middle, one rate-limited key for both supervision and implementation, no isolation between a proof and the work that produced it, and no way to verify a handoff by reading an artefact written by another context.

Research favours the opposite shape: **one small manager context plus short-lived workers with clean context**, communicating through files. That is what the repo now has. The new sessions the owner sees are not extra agents to manage — they are one bounded ticket each, and they disappear when the reply is written.

## What is worth changing

Not the number of sessions, but their **clarity**:

- Worker session titles should say what ticket they serve, so a reader does not wonder who they are.
- The manager stays in one permanent session and owns outcomes, money, scope and review.
- Workers stay short, one ticket, one worktree, one reply. No worker holds the owner conversation.
- If the owner explicitly wants a one-session mode, it should be an opt-in flag, never the default, and the proof must record the degraded isolation. It is not implemented here because the owner asked for research on what is best.

## Boundary

Money, account reviews and another maintainer's merge remain owner-only in either mode.

## Money

Settled external revenue remains $0.00, 0 orders. Session topology changes latency and trust, not demand.
