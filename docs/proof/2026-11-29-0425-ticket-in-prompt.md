# The worker no longer has to find a ticket file that is not in its worktree (2026-11-29 04:25 WIB)

## Evidence

The started operator session reported: "The ticket file wasn't found at that exact path", "No ticket named `...-1039.md` exists anywhere in the repo", and spent multiple steps searching worktrees and HEAD. The ticket existed in the manager's checkout only; dispatch creates a worktree from committed main, so the uncommitted ticket was not there.

## Fix

`buildPrompt` now embeds the exact ticket text in the prompt with an explicit instruction: the file may exist only in the manager's checkout, work from this text, do not stop if the file is missing. `dispatch` reads the ticket from the manager queue and passes it into `planDispatch`. A failing test was written first and watched fail, then all 23 dispatch tests pass; `npm test` and `npm run check` green.

## Boundary

The reply still carries `answered: <ticket file>` and is written in the worker's own worktree, then shipped through its PR. The original file does not have to exist in that worktree for the reply to be valid.

## Money

Settled external revenue remains $0.00, 0 orders. Removing a worker's confusion removes wasted steps, not the need for a buyer.
