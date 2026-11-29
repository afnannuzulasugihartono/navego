# Single-worker eval harness — design spec

@last-edited: 2026-11-29 UTC+7
@status: awaiting owner review; no implementation follows until the spec is approved and an implementation plan is written.

## Intent

Replace the current four-lane, three-slot agent fleet with **one worker plus deterministic gates**. "Done" means the artifact of the surface being changed is finished — website, extension, MCP server, local CLI, hosted function or shared core. For a website a stranger sees price, action and proof in one screen; for an extension a driven browser produces the real file/state; for an MCP server a tool call returns verified state. A reply, proof file, pull request or green CI alone is never done.

The owner cannot watch several agent conversations at once. The system must therefore expose one board row per task with the current gate, the live artifact and the last failed check, so the owner can monitor by reading, not by following transcripts.

## Evidence and sources

- Anthropic, *Building effective agents*: simplest composable patterns win; use workflows for defined tasks, agents only when flexibility is required; show planning steps and design good agent-computer interfaces. https://www.anthropic.com/engineering/building-effective-agents
- Cemri et al., *Why Do Multi-Agent LLM Systems Fail?* (MAST): 41–86.7% failure across seven multi-agent systems; 14 failure modes including premature termination and incomplete verification; a workflow intervention raised success by 9.4%. https://arxiv.org/abs/2503.13657
- Anthropic, *Demystifying evals for AI agents*: grade the outcome (database/DOM state), not the transcript; start with 20–50 real tasks, give each a reference solution, combine deterministic graders with a rubric, use pass^k for consistency. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
- SWE-bench: fail-to-pass tests are the primary signal. https://www.swebench.com/original.html
- Nielsen Norman Group: 79% scan, 16% read word-by-word; concise +58%, scannable +47%, objective +27%, all three +124%; promotional copy adds cognitive load. https://www.nngroup.com/articles/how-users-read-on-the-web/
- Nielsen Norman Group: users read at most 28% of a page's words, realistically 20%. https://www.nngroup.com/articles/how-little-do-users-read/
- Nielsen Norman Group: progressive disclosure shows a few important options and defers the rest; improves learnability, efficiency and error rate. https://www.nngroup.com/articles/progressive-disclosure/

## Success criteria for any surface

A task passes only when all four hold:

1. **First-use surface**: the primary result is visible or callable without reading documentation — website first screen, extension popup/action, MCP tool call, CLI command, or hosted endpoint response.
2. **Deterministic grader**: the harness for that surface asserts the final state (website DOM/state, extension artifact in a real browser, MCP tool result, CLI output/exit code, function response/database row). A fail-to-pass test pins each required result.
3. **Human rubric (5-second test)**: a stranger can say what the thing does, what to do first and what proof exists after five seconds on that surface. Recorded as one screenshot or one transcript plus one line, not a report.
4. **Progressive disclosure**: every secondary fact sits behind one link, flag or optional tool; the primary surface contains one idea per block and objective language.

No document, reply file, pull request or CI result counts as completion on its own. The same rule applies to `extension/`, `local/`, `shared/`, `hosted/functions/`, `site/` and scripts.

## Architecture

```
owner -> one task board row
          |
          v
      orchestrator (deterministic workflow)
        |        |          |          |
     define    build      verify      close
     task +    runtime    graders     only on
     graders   change     + rubric    all green
          ^                    |
          +----- retry <3 -----+
```

- **Orchestrator**: a deterministic workflow, not a peer agent. It reads one task, writes its graders before work starts, and owns the stop conditions.
- **Worker**: exactly one credential slot (`nvidia-1`) runs lane workers; the other two are disabled in `docs/agent-roles/keys.json`. The worker edits runtime code and tests inside one worktree.
- **Grader**: deterministic checks first (unit tests, the surface's own harness — browser DOM/state, extension-driven browser, MCP protocol call, CLI output, function response, static analysis); a short rubric only for the scan/psychology part. Grading reads the final artifact, not the agent's message history.
- **Observer**: one board (`docs/agent-roles/loop/state.md`) with columns for gate, live URL, last failed check, attempts and artifact path. The owner reads this instead of sessions.
- **Memory**: one ticket, one runtime change, one PR, one reply in the same PR. An untracked reply cannot close a task (already enforced).

## Data flow

1. Task is written with: surface (`website | extension | mcp-server | local-cli | hosted-function | shared-core`), user-visible outcome, first-use constraints, grader commands, reference artifact/URL, and maximum attempts (3).
2. Orchestrator marks the row `defining`; it refuses to start if the grader is missing or ambiguous.
3. Worker changes runtime files; it must run the grader red before and green after.
4. Orchestrator drives the live artifact after deploy and grades it. Failure sends the same task back to the worker with the exact failed assertion; after three failures the row is `blocked` with the reason.
5. On pass, the row is `done` with the live URL and screenshot. No documentation-only step is allowed to mark `done`.

## Error handling

- A worker that stops or times out: marker released by the watchdog, task returns to the queue; no second worker starts while the single slot is live.
- A grader that cannot run: `unknown`, never `passed`.
- An eval that can be gamed (text present but page broken): fail-to-pass plus DOM state and visual assertion must all pass; a text-only match is insufficient.
- Owner-only boundaries (payment, account review, marketplace merge) remain outside the system and are reported as blockers, not retried.

## Retirement of agent bookkeeping and repo hygiene

All bookkeeping produced by the retired agents is removed: role files, generated agent configs, queue tickets and replies, status/board files, proof receipts, audit/finding registers, and the fleet scripts that only served peer lanes. Runtime source, tests, migrations and product documentation written by an agent are **not** bookkeeping: they are the product and stay unless separately deprecated.

After removal, the repo uses one naming convention: kebab-case directories and files; `site/`, `extension/`, `local/`, `shared/`, `hosted/`, `scripts/dev|release|verify`, `tests/<surface>`, `docs/` for human docs and `docs/proof/YYYY-MM-DD-<surface>-<topic>.md` for evidence. Every rename updates imports, scripts, gates and the decision register in the same commit.

## Scope and out of scope

In scope: worker count, orchestrator workflow, grader format per surface, board columns, stop conditions, first-use rules for every repo surface, removal of agent bookkeeping, and repo-wide naming/structure cleanup.

Out of scope: new pricing, new public actions, payment capture, more agent roles, subagents, and any marketing claim. The existing gates (`gates.lock`, boundary locks, role scopes, research gate, decision register) are not weakened.

## Testing

- Unit tests pin: one worker slot, grader-required-before-start, no docs-only closure, max attempts, and board row fields.
- Integration: one task per surface driven end to end — website live URL with a five-second screenshot, extension browser test producing a real file, MCP tool call returning verified state, CLI/action command with exit code and output, hosted function with a database row — each with red/green grader output.
- Regression: the existing `npm test`, `npm run check`, `roles:check` and browser-extension test stay green.

## First implementation slice (after approval)

1. Add a task contract file with a `surface` enum, grader fields and a deterministic validator.
2. Change the loop to drive the definition → build → verify → close workflow with one worker.
3. Extend the board with gate, live/reference artifact, last failed check and attempts.
4. Pin all of the above with tests before changing behavior.
