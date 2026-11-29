# Throughput no longer waits for the hourly run (2026-11-29 10:45 WIB)

## Owner's point

The owner noticed the operator automation was still hourly, so ordinary work could wait an hour. Correct.

## Change

- Added automation `aut_2249f3aef001EjczrQeXD0l4NR`: shell-only, every 2 minutes, running `handoff.ts`. It spends no model requests and dispatches only when a slot is free, so it cannot double-start a lane.
- The hourly operator run is now documented as strategy review only: audit, mission step, outcome verification. Task flow belongs to the handoff watcher.
- `docs/automations.md` updated; the duplicate strategy row removed.

## Boundary

The harness has no filesystem event trigger, so a two-minute shell poll is the shortest honest safety net. Normal work still chains at task completion; the poll only covers a queue that no finishing session woke.

## Money

Settled external revenue remains $0.00, 0 orders. A shorter wait does not create a buyer.
