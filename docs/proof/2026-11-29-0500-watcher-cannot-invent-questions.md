# The watcher cannot invent problems (2026-11-29 05:00 WIB)

## Honest correction

The owner challenged the claim that a shell automation finds problems by itself. It does not. `growth-loop.ts` ranks the numeric fields in `agents/shared/audits/register.json`, picks the highest weighted gap whose value is below target, and copies that gap's pre-written `next_question` into the ticket. The questions were written earlier by a model; the watcher only reads and sorts them. It has no understanding of the site or the product.

## Fix

- Generated tickets now require the model worker to rewrite the gap's `next_question` in the register with the newly named problem before queueing the next ticket. Otherwise the watcher would repeat a stale question forever.
- `agents/shared/audits/**` added to the operator scope so the worker is actually allowed to write that file; role files regenerated and `roles:check` green.
- A failing test was written first and watched fail, then passed. `npm test` and `npm run check` green.

## Division of labour

Watcher = read numbers, rank, route. Model worker = name the problem, research the cause, write the finding, fix, measure, and rewrite the question. Owner = money, account review, marketplace merge.

## Money

Settled external revenue remains $0.00, 0 orders.
