# Internet research is now a gate, not a preference (2026-11-29 03:30 WIB)

## Owner point

Research must not be confined to the repository. An agent should actively read the public internet.

## Change

- `research-gate.ts` refuses any ticket whose URLs are only `navego.pages.dev` or our own GitHub repository. At least one other `https://` source is required. A repo-only finding is a self-report, not evidence about why strangers do not come or buy.
- `growth-loop.ts` puts a verified public source (`https://www.nngroup.com/articles/how-users-read-on-the-web/`) on every generated research ticket, alongside the live artefact URL.
- The research ticket template and operator runbook now state the same rule: use the internet browser, name an openable external source, include counter-evidence.

Four failing tests were written first: own-only URLs refused, public source accepted, generated ticket carries the external URL and passes the gate. Eighteen gate/growth tests pass; `npm test` and `npm run check` green.

## Boundary

The gate checks that a source is public and outside our own surfaces. It does not judge whether the source is trustworthy or whether the synthesis is correct — that remains the model's work and the reviewer's gap.

## Money

Settled external revenue remains $0.00, 0 orders. Reading the internet helps diagnosis; it is not revenue.
