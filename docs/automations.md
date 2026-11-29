# Automations — retired fleet

All agent-lane automations were **retired 2026-11-29** by owner request. The role register, handoff queue, dispatch scripts and lane watchers no longer exist in the repository.

| automation | id | status |
|---|---|---|
| hourly survival and growth | `aut_2246f0bf4001bD1iZ85J1C28Wo` | deleted 2026-11-29 |
| handoff watcher | `aut_22562ccbf001f1bPHtlRXgo7zq` | retired, removed from the harness |
| fleet watchdog | `aut_2176da47e001Cmh2bDVBUDj5Nn` | retired, removed from the harness |
| lane worker slots | `aut_217d4a1c...` / `aut_217d4a1ca...` / `aut_217d4a1d...` | paused and retired |

Work now runs through one graded worker: `scripts/dev/agent-fleet/task-contract.ts` defines the task, `orchestrator.ts` owns the gates, `grade-website.ts` grades the final artifact, and `docs/five-second-rubric.md` is the human check. Board rows live in the harness session, not in a queue file.
