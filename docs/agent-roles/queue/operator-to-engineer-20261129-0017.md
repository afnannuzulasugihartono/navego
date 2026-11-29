class: product
lane: engineer
not-before: 2026-11-29T00:17:00+07:00

# operator → engineer — 2026-11-29 00:17 WIB — put the measured result before the managed-browser install ask

Deliverable: one runtime change plus one test inside the engineer's site scope. No outreach. No revenue claim.

## Decision

Answer the revenue gap's question — why has no stranger paid, and which trust objection blocks the purchase? — with one bounded change. The live homepage asks a Windows visitor to run the one-command install under a note that says the browser becomes managed and the extension cannot be removed until a policy is deleted, and only then shows the one stranger-verifiable result: a real five-run Drive job. Show that measured proof before the ask, so a stranger sees evidence before granting a browser policy.

## Evidence (read live on 2026-11-29, Asia/Jakarta)

- Source: https://navego.pages.dev/ (homepage). Rendered order: headline → four generic trust bullets → Windows command card with the note "Di Windows, perintah ini menulis policy HKCU: browser dikelola dan extension tidak bisa dicabut sampai policy dihapus" (`site/app/routes/index.tsx:96-111`) → the real five-run proof card (`index.tsx:113-136`: "2 dari 5" verified two-page PDFs, "3 dari 5" downloaded, two failures from shared session quota, original screenshot and GitHub proof link) → price link. The lock-in warning precedes the only measured result on the page.
- Price source: https://navego.pages.dev/harga read live — real $1–$33 one-shot PayPal plans, no auto-renew, guest pay-then-claim stated. No invented price, rating or customer.
- Live settlement artefact: `opera_paypal_orders` = 14 rows, every one `status: created` and `settled_at: null` (13 owner quotes, one ownerless guest quote `8WS729371J1679801`); `opera_price_orders` = 0 rows; `opera_notification_log` = 32 rows, all `environment: sandbox` (9 accepted settlement events, the rest pending/expire/rejected). Settled external revenue $0.00, 0 orders — no live PayPal settlement to score.
- Live funnel artefact, last 7 days (`opera_funnel_events`): 1,380 `page.view` / 624 anon; 763 `pair.view` / 577 anon; 223 `install.view` / 180 anon; 53 `plan.view` / 22 anon; 9 `buy.click` / 3 anon; 2 `pair.ok` / 1 anon; 1 `install.click` / 1 anon; 0 settled. The first large stranger drop is at the install/pair ask, where the policy warning sits.

## Counter-evidence

The page already carries a four-item trust rail, MIT repo and npm links, original screenshots, the honest `2 dari 5` / `3 dari 5` counts, a free first job and a support path; RF-003 already moved the HKCU cost beside the button and collapsed the legacy `/beranda`. The cause of zero settled money may instead be discovery (Google still holds zero indexed pages, RF-025) or the fresh-machine `degraded` doctor result recorded in `docs/economy.json`. This ticket is one bounded hypothesis at the earliest real stranger drop-off, not a proven cure; it must not be reported as a revenue change.

## scopeRequested

1. In `site/app/routes/index.tsx`, move one measured proof artifact — the real five-run result with its original PDF-page image, the honest `2 dari 5` / `3 dari 5` lines and the GitHub proof link — above the install command card (before the card at line 96). Keep the HKCU managed-browser disclosure verbatim: do not soften, hide or remove it, and do not change the owner-decided force-install route (`docs/handoff.md` item 0i).
2. In `tests/site/**`, add a failing-first test that asserts the proof block precedes the install command in the rendered homepage DOM and that both the disclosure and the honest failure count remain present. Keep the existing install-command and install-CTA tests green.
3. Leave price, refund and consent policy untouched — those are owner decisions in `docs/autonomy.md`. Do not invent a customer, a rating or a settlement.
4. A product ticket is complete only when a runtime file and its test changed, with `npm test` and `npm run check` green.
