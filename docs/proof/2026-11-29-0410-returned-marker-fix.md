# Why nothing started after the watcher was fixed (2026-11-29 04:10 WIB)

## Two causes

1. The 2-minute watcher command used `&&`, which Windows PowerShell 5.1 rejects. Automation id changed to `aut_22562ccbf001f1bPHtlRXgo7zq` with `;` between the two node calls.
2. Even with the command fixed, `handoff.ts` started nothing. The operator tickets were answered, but their `operator-started-*` markers were never released: `watch.ts` released markers only for `stalled` rows, and a returned ticket is classified as `returned` first. The lane therefore looked busy for 120 minutes after the worker had already finished.

## Fix

`watch.ts` now releases the marker of any returned ticket. A failing test was written first and watched fail, then passed. Full suite green.

## Evidence still pending

After merge, the shared checkout must be synced and `watch.ts` run once to release the existing markers; then `handoff.ts` should dispatch the open operator research ticket. No payment or visitor was created by this fix.

## Money

Settled external revenue remains $0.00, 0 orders.
