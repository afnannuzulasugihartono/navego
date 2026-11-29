# The automation fleet

The automations that open sessions, the role each one serves, and the liveness
rule that keeps a dead lane from stopping the queue. The role register
(`docs/agent-roles/registry.json`) names the manager's automations; this file
names the whole fleet so a reader of the repository can see what is running
without opening the harness.

| automation | id | role | schedule (Asia/Jakarta) | what it does |
|---|---|---|---|---|
| hourly survival and growth | `aut_2246f0bf4001bD1iZ85J1C28Wo` | `operator` | **deleted 2026-11-29** | removed at owner request; the 2-minute handoff watcher now owns task dispatch |
| the console session | `ses_df1a6877cffen04QvCBE2T0ysR` | `operator` (manager) | the conversation itself | the manager runs as the `operator` agent, not as the default `build` agent: the session is titled `slot-console/agent-manager-20261126`, its directory is the repository, and the harness enforces the manager's own scope instead of leaving the role in the prose of a prompt |
| task handoff | in-repo script scripts/dev/agent-fleet/handoff.ts | the ticket's lane | when a ticket or reply is written | dispatches the next ready lane immediately; this replaced the three hourly dispatcher crons |
| handoff watcher | `aut_22514ada3001SK77t4Zxi3L20O` | the ticket's lane | every 2 minutes | shell-only cycle that runs `growth-loop.ts` then `handoff.ts`, so a finished research cycle immediately opens and dispatches the next bounded task; it spends no model requests and dispatches only when a slot is free |
| fleet watchdog | `aut_2176da47e001Cmh2bDVBUDj5Nn` | `operator` (manager) | every 10 minutes | runs `scripts/dev/agent-fleet/watch.ts`: classifies every ticket from the process table and the lane session's heartbeat, releases a marker whose worker is gone or silent, blocks a ticket after three releases, counts the child sessions a lane dispatched, and writes `docs/agent-roles/loop/state.md` |
| ~~lane worker nvidia-1~~ (paused) | `aut_217d4a1c0001gbzCQ0Tz6Qn4Ki` | the ticket lane | **paused** | replaced by task handoff; the in-repo handoff.ts dispatches this slot when a ticket or reply is written |
| ~~lane worker nvidia-2~~ (paused) | `aut_217d4a1ca001t6HCp4ZkbZ09ug` | the ticket lane | **paused** | replaced by task handoff; the in-repo handoff.ts dispatches this slot when a ticket or reply is written |
| ~~lane worker nvidia-3~~ (paused) | `aut_217d4a1d0001lnJZJiWPNbYRF2` | the ticket lane | **paused** | replaced by task handoff; the in-repo handoff.ts dispatches this slot when a ticket or reply is written |

The dispatch logic lives in the repository, not in the harness:
`scripts/dev/agent-fleet/dispatch.ts` reads the queue and the credential
roster, takes the oldest ready ticket, writes the started marker with the
ticket, the slot and the session title, and starts the lane session detached.
The lane prompt it sends asks for the reply that carries `answered: <ticket>`
and forbids subagents, because a child session multiplies requests on the same
40 rpm key.

The lane workers never dispatch a ticket whose lane has a started marker
younger than two hours, and they skip a ticket whose reply carries
`answered: <ticket>`. The watchdog is the faster signal: it checks the
operating system's process table and the lane session's own heartbeat every
ten minutes, so a worker that dies two minutes after it starts is released on
the next tick instead of holding the ticket for two hours.

## Retired

These are kept so a reader can see what was replaced, not as live capacity:

| automation | id | why it is off |
|---|---|---|
| lane worker nvidia-1 (unscoped) | `aut_21624dbdf001Y3bi1s0M32O11k` | replaced by the scoped worker that carries the scope gate |
| lane worker nvidia-2 (unscoped) | `aut_21624dbeb0018q7GAYE5YywqsS` | replaced by the scoped worker that carries the scope gate |
| lane worker nvidia-1 (scoped) | `aut_2170b6a95001RcA1lTHorG1lGH` | replaced by the repository dispatcher, whose reply detection reads every `answered:` line instead of one file-name pattern |
| lane worker nvidia-2 (scoped) | `aut_2170b6a9e001VklUCpVJA69dKX` | replaced by the repository dispatcher for the same reason |
| hourly survival and growth (first) | `aut_21421fd5c001SHZTGFdHocNTwY` | recreated when the Supabase tool name changed; the score state was carried over |
| ~~hourly survival and growth~~ (removed 2026-11-29) | `aut_2246f0bf4001bD1iZ85J1C28Wo` | `operator` | **deleted** | owner asked for trigger-based flow; the handoff watcher now owns task dispatch |
