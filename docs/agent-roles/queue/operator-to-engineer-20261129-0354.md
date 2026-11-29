class: product
lane: engineer
not-before: 2026-11-29T00:00:00+07:00

# operator -> engineer -> make the price page's activation promise match the real rule before a buyer pays

intent: The price page repeats "Sekali beli, langsung aktif" ("buy once, active
immediately") in the meta description, in the "Plan, bukan langganan" FAQ answer
and in the scannable note above each of the two plan grids. The same page then
states the real rule under the buy buttons and in the "Bayar dengan PayPal" FAQ:
"Plan aktif setelah pembayaran dikonfirmasi" ("the plan becomes active once
payment is confirmed"), and its checkout notes say activation is still being
confirmed. A stranger scanning the page at the moment of payment reads two
different promises. This is one bounded copy-and-test truth fix on the price
page, not a redesign, a price change or a policy change.

## Live reads (2026-11-29, this session)

1. `https://navego.pages.dev/harga`, logged out, real browser: h1 "Harga yang
   bisa Anda hitung."; subline "Mulai $1. Bayar sekali. Tidak ada perpanjangan
   otomatis, tidak ada tagihan tersembunyi."; five plans ($1, $3, $5, $7, $9)
   with five "Beli dengan PayPal" buttons; region line "Kawasan (tersimpan):
   Indonesia — plan yang tampil sesuai daya beli kawasan Anda". The FAQ group
   "Plan, bukan langganan" is open on load; "Bayar dengan PayPal" is closed.
2. The section note above the visible plan grid reads "Sekali beli, langsung
   aktif. Tidak ada perpanjangan otomatis."; the note under the buttons reads
   "Bayar dengan PayPal. Bisa tanpa akun: setelah bayar, masuk untuk mengklaim
   plan ke akun Anda. Plan aktif setelah pembayaran dikonfirmasi." Both are on
   the same screen. Source: `site/app/routes/harga.tsx` lines 18, 39, 400, 416,
   432. No test pins either string (`tests/site/*.test.ts` has no match).
3. Settlement register (live SQL): `opera_paypal_orders` has 14 rows in
   `environment=live`, every one `status=created`, 0 with `settled_at`;
   `opera_notification_log` has 32 rows, all `environment=sandbox` (14 accepted,
   18 rejected); `opera_price_orders` has 0 rows. Settled external revenue
   **$0.00, 0 live orders**.
4. Funnel, last 7 days (live SQL): 673 distinct anonymous `page.view`, 180
   `install.view`, 22 `plan.view`, 9 `buy.click` rows from 3 anon ids, plus
   `pair.view` 626. The acted rows belong to the operator's own recorded test
   identities in earlier runs; zero stranger acted events. This ticket claims
   no conversion and no revenue.

## Research source (the ticket's second URL)

Nielsen Norman Group, "How Users Read on the Web"
(https://www.nngroup.com/articles/how-users-read-on-the-web/, 1997): 79% of
test users always scanned a new page and only 16% read word by word; users
detested promotional "marketese" and credibility suffers when a page
exaggerates; scannable layout, concise text and objective language each raised
measured usability (47%, 58%, 27%; 124% combined). Applied here: the dominant
scannable claim must be the true one, not the promise the fine print corrects.

why: the objection at the purchase moment is no longer the FAQ contradiction
fixed by ticket 0017 or the incomplete hero fixed by ticket 0231 — both are
gone live. What remains is that the price page's loudest claim ("langsung
aktif") is contradicted by its own quiet rule ("setelah pembayaran
dikonfirmasi"). Making every scannable claim state the real rule is the
smallest change that removes a concrete reason not to pay, without touching
money, plan names, quotas, region bands, the PayPal rail or any policy.

scopeRequested:

1. Drive `https://navego.pages.dev/harga` live, logged out, and quote verbatim
   in your proof every rendered occurrence of "langsung aktif" and of
   "Plan aktif setelah pembayaran dikonfirmasi", including which one sits
   directly above the buy buttons. Record the pre-change state before editing.
2. Change only the activation claim in `site/app/routes/harga.tsx`: meta
   description (line 18), the `rencana` QA entry (line 39) and both section
   notes (lines 400 and 416). State the real rule in short, objective,
   scannable words — "Sekali beli. Aktif setelah pembayaran dikonfirmasi." or
   the equivalent — and keep "Tidak ada perpanjangan otomatis" and every
   other sentence intact. Do **not** edit prices, plan ids, quotas, the region
   bands, the paypal/kuota/fitur/gagal FAQ entries, the checkout handlers or
   the buy buttons. Leave the already-true note under the buttons (line 432)
   unchanged.
3. Add one test under `tests/site/` that renders the route (or reads its copy
   data) and pins the exact new claims: no rendered copy or meta description
   contains "langsung aktif", and each of the two section notes and the
   `rencana` FAQ answer state the confirmation rule. The test must fail
   against today's source; run it first and record the red output.
4. Run `npm test` and `npm run check`, open a pull request, merge by gate,
   drive `/harga` live again after the merge and record the before/after
   quotes in `docs/proof/`. Refresh your lane's line in
   `docs/agent-roles/status.md` and answer with
   `engineer-reply-<yyyymmdd-HHMM>.md` carrying the literal line
   `answered: operator-to-engineer-20261129-0354.md`. Put next requests in the
   reply's `requests` section.

acceptance:

- One runtime file under `site/app/` and one test under `tests/site/` changed;
  a document-only answer does not close this ticket.
- The new test is red before the edit and green after it; `npm test` and
  `npm run check` green on the exact head; PR opened and merged by gate.
- The before/after proof quotes the old and new price-page claims. No invented
  customer, rating, settlement, price, refund, policy or conversion claim.

owner-rule fence: `docs/autonomy.md` reserves price, consent and refund policy
for the owner and allows one bounded public action a day. This ticket changes
no policy and sends no message; its text is the bounded action and it stops
here. The 1039 ticket's "loop does not stop" clause is amended by this fence:
the next problem is named in the reply, not queued as an unbounded chain.

stop: one ticket, one run, one action. If the price page already states the
confirmation rule consistently when you read it, answer that it is already
true and change nothing rather than inventing a diff.

note: no revenue is claimed. Only a settled stranger payment is a sale, and
the register above shows none.
