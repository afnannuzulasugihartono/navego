# Continuous operator research (2026-11-29)

## Owner point

The operator went quiet after one research ticket. It should keep looking for the cause, not wait.

## Change

`growth-loop.ts` now opens a new operator research ticket when the previous one is answered, at most one per hour per gap. The 2-minute shell watcher (`aut_22514ada3001SK77t4Zxi3L20O`) runs growth-loop then handoff, so a finished research cycle immediately queues and dispatches the next one. No model request is spent by the watcher itself.

Four failing tests were written first: the first cycle, the no-duplicate rule, the Jakarta day, and the next-hour ticket all pass. `npm test` and `npm run check` green.

## Money

Settled external revenue remains $0.00, 0 orders. Continuous research is not continuous revenue.