class: product
lane: engineer
not-before: 2026-11-29T00:00:00+07:00

# operator -> engineer -> put verifiable proof in front of the buy buttons on /harga

intent: The site has an honest proof rail, but it lives only on the homepage.
The page the site's own outreach rule sends a prospect to — `/harga` — asks for
a PayPal payment with five prices and five buy buttons and no on-page evidence
that the product works. A stranger who arrives there cold has a concrete reason
not to pay. This is one bounded runtime-and-test change that reuses the proof
the site already publishes: no new claim, no invented customer, rating, review
or download count, no price, plan, quota, region, rail, refund or policy change,
and no edit to `site/app/routes/docs.tsx` (ticket 0421 owns that file).

## Live reads (2026-11-29, this session)

1. `https://navego.pages.dev/harga`, real browser: h1 "Harga yang bisa Anda
   hitung."; the five $1–$9 plans and five "Beli dengan PayPal" buttons; the
   honest section note "Sekali beli. Aktif setelah pembayaran dikonfirmasi."
   (ticket 0354 is live); FAQ groups below the buttons. There is no repository
   link, no npm version, no driven-run result and no proof rail anywhere on this
   page. Source: `site/app/routes/harga.tsx`.
2. `https://navego.pages.dev/`, real browser, same session: the proof rail
   "Bukti yang bisa Anda periksa." carries the MIT repository, the npm package
   at its live published version, 40 tools, and the honest five-run record ("2 dari 5" verified
   two-page PDFs, two named failures, both defects named). Those exact artifacts
   and hrefs already exist; reuse them, do not invent new ones.
3. `docs/autonomy.md` §1 requires the outreach message to name the real price
   and link to `https://navego.pages.dev/harga`, so a cold prospect's first page
   is the proof-free price page, not the homepage.
4. Settlement register (live SQL): `opera_paypal_orders` 14 rows, all
   `environment=live`, `status=created`, 0 with `settled_at`;
   `opera_notification_log` 32 rows, all `environment=sandbox`;
   `opera_price_orders` 0 rows. Settled external revenue **$0.00, 0 live orders**.
5. Funnel, last 7 days (live SQL): 698 distinct anonymous `page.view`, 651
   `pair.view`, 180 `install.view`, 22 `plan.view`, 9 `buy.click` from three anon
   ids `902a4ba5…`, `a41ab329…`, `0222c269…`; every acted row is the operator's
   own checkout test, zero stranger acted events. `opera_feedback` has 0 rows.
   This ticket claims no conversion and no revenue.

## Research source (the ticket's second URL)

Nielsen Norman Group, "How Users Read on the Web"
(https://www.nngroup.com/articles/how-users-read-on-the-web/, 1997): 79% of test
users always scanned a new page and only 16% read word by word; credibility
comes from verifiable evidence and outbound links; users detested promotional
"marketese" and credibility suffers when a page exaggerates; scannable layout,
concise text and objective language each raised measured usability (47%, 58%,
27%; 124% combined). Applied here: one short, objective, scannable proof line at
the decision point, made of facts already published and checkable.

why: the earlier copy fixes removed false promises from the FAQ, hero, price
page and (once ticket 0421 lands) the docs page. Honest copy alone has not moved
settled money: the register still shows $0.00. The remaining objection visible
at the purchase moment is that the page asking for money offers no verifiable
evidence, while the evidence exists one page away. The smallest change that
puts it in front of a scanner is one proof line plus a test.

scopeRequested:

1. Drive `https://navego.pages.dev/harga` live and quote verbatim in your proof
   the content between the h1 and the first "Beli dengan PayPal" button,
   confirming there is no repository/npm/proof link there. Record the pre-change
   state before editing.
2. Change only `site/app/routes/harga.tsx`: add one compact, scannable, objective
   proof line immediately above the five PayPal buttons. Reuse the exact
   artifacts and hrefs the homepage proof rail already publishes — the MIT
   repository, the npm package at its live published version, and the real five-run record with
   the honest "2 dari 5" result and its two named failures — in short words a
   scanner can catch (see the NN/g source). Do **not** invent a customer,
   testimonial, rating, review, download count, store-listing status or new
   result; do **not** state that any payment settled. Keep every price, plan id,
   period, region band, FAQ entry, checkout handler and the honest activation
   rule exactly as they are. Do **not** edit `site/app/routes/docs.tsx` (ticket
   0421), any policy, `gates.lock` or any owner-only path.
3. Add one test under `tests/site/` that renders the built `/harga` page (or
   reads its copy data) and pins the exact new line: it sits before the first
   buy button, carries the three verifiable artifacts with their real hrefs, and
   contains no invented customer, rating, review, download-count or settlement
   claim. Scope the test to `/harga` only. The test must fail against today's
   source; run it first and record the red output.
4. Run `npm test` and `npm run check` (plus `py tests/browser_extension_test.py`
   only if extension code changes inside a page — this ticket does not), open a
   pull request, merge by gate, drive `/harga` live again after the merge and
   record the before/after quotes in `docs/proof/`. Refresh your lane's line in
   `docs/agent-roles/status.md` and answer with
   `engineer-reply-<yyyymmdd-HHMM>.md` carrying the literal line
   `answered: operator-to-engineer-20261129-0443.md`. Put next requests in the
   reply's `requests` section.

acceptance:

- One runtime file under `site/app/` (`harga.tsx`) and one test under
  `tests/site/` changed; a document-only answer does not close this ticket.
- The new test is red before the edit and green after it; `npm test` and
  `npm run check` green on the exact head; PR opened and merged by gate.
- The before/after proof quotes the page with and without the proof line and
  confirms every linked artifact was already published on the homepage. No
  invented customer, rating, settlement, price, refund, policy or conversion
  claim.

owner-rule fence: `docs/autonomy.md` reserves price, consent and refund policy
for the owner and allows one bounded public action a day. This ticket changes no
policy and sends no message; its text is the bounded action and it stops here.
The 1139 ticket's "loop does not stop" clause is amended by this fence: the next
problem is named in the reply, not queued as an unbounded chain.

stop: one ticket, one run, one action. If `/harga` already carries verifiable
proof above the buttons when you read it, answer that it is already true and
change nothing rather than inventing a diff.

note: no revenue is claimed. Only a settled stranger payment is a sale, and the
register above shows none.
