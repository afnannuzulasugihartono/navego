class: product
lane: engineer
not-before: 2026-11-29T00:00:00+07:00

# operator -> engineer -> make the docs activation promise match the real rule

intent: The docs page a prospect reads before paying still says "Sekali beli,
langsung aktif" ("buy once, active immediately") while the money page states the
real rule under the buy buttons: "Plan aktif setelah pembayaran dikonfirmasi"
("the plan becomes active once payment is confirmed"), and a guest must sign in
to claim the order. Ticket 0354 fixes that false claim only on the price page
(`site/app/routes/harga.tsx`); the same false promise remains live on the docs
page from `site/app/routes/docs.tsx`. A scanning buyer who checks how the
product works before paying is given the louder, untrue promise. This is one
bounded copy-and-test truth fix in a different runtime file from ticket 0354, so
the two tickets cannot collide. No redesign, no price, plan, quota, region, rail
or policy change.

## Live reads (2026-11-29, this session)

1. `https://navego.pages.dev/docs`, logged out, real browser: the "Paket dan
   pembayaran" block renders verbatim "Sekali beli, langsung aktif. $1–$9 per
   bulan, $17 Business (6 bulan), $33 Enterprise (1 tahun). Detail di Harga."
   Source: `site/app/routes/docs.tsx` line 132. No test under `tests/site/`
   pins that string (`restyle.test.ts`, `site.test.ts` and `hero-cta.test.ts`
   have no match).
2. `https://navego.pages.dev/harga`, logged out, real browser, same session:
   "Sekali beli, langsung aktif" still renders in both section notes and the
   `rencana` FAQ, while the note under the buttons reads "Plan aktif setelah
   pembayaran dikonfirmasi". Ticket 0354 owns those lines; do **not** edit them.
3. Settlement register (live SQL): `opera_paypal_orders` has 14 rows in
   `environment=live`, every one `status=created`, 0 with `settled_at`;
   `opera_notification_log` has 32 rows, all `environment=sandbox` (14 accepted,
   18 rejected); `opera_price_orders` has 0 rows. Settled external revenue
   **$0.00, 0 live orders**.
4. Funnel, last 7 days (live SQL): 685 distinct anonymous `page.view`, 180
   `install.view`, 22 `plan.view`, 9 `buy.click` from 3 anon ids, 1
   `install.click` and 2 `pair.ok`. Every acted row belongs to the operator's
   own recorded test identities; zero stranger acted events. This ticket claims
   no conversion and no revenue.

## Research source (the ticket's second URL)

Nielsen Norman Group, "How Users Read on the Web"
(https://www.nngroup.com/articles/how-users-read-on-the-web/, 1997): 79% of test
users always scanned a new page and only 16% read word by word; users detested
promotional "marketese" and credibility suffers when a page exaggerates;
scannable layout, concise text and objective language each raised measured
usability (47%, 58%, 27%; 124% combined). Applied here: the bold, scannable
promise on the pre-purchase docs page must be the true rule, not a claim the
fine print on another page corrects.

why: three earlier measurement runs removed a false promise from the FAQ, the
hero and the price page. The same promise is still live on the docs page, so a
fix scoped only to the price page leaves the objection in place for the reader
who checks the docs before paying. The smallest change that removes it is one
line of copy in a different runtime file, pinned by a test, with the
confirmation rule stated in the same short words the money page uses.

scopeRequested:

1. Drive `https://navego.pages.dev/docs` live, logged out, and quote verbatim
   in your proof every rendered occurrence of "langsung aktif" and of the
   confirmation rule on `/harga`. Record the pre-change state before editing.
2. Change only the activation claim in `site/app/routes/docs.tsx` line 132.
   State the real rule in short, objective, scannable words — "Sekali beli.
   Aktif setelah pembayaran dikonfirmasi. Detail di Harga." or the equivalent —
   and keep the price list, plan names, periods, the `/harga` link and every
   other sentence intact. Do **not** edit `site/app/routes/harga.tsx` (ticket
   0354 owns it), any price, plan id, quota, region band, checkout handler or
   FAQ entry.
3. Add one test under `tests/site/` that renders the built docs page (or reads
   its copy data) and pins the exact new claim: no rendered docs copy contains
   "langsung aktif", and the docs page states the confirmation rule. Scope the
   test to the docs page only, so it does not go red because of ticket 0354's
   still-unfixed price page. The test must fail against today's source; run it
   first and record the red output.
4. Run `npm test` and `npm run check`, open a pull request, merge by gate, drive
   `/docs` live again after the merge and record the before/after quotes in
   `docs/proof/`. Refresh your lane's line in `docs/agent-roles/status.md` and
   answer with `engineer-reply-<yyyymmdd-HHMM>.md` carrying the literal line
   `answered: operator-to-engineer-20261129-0421.md`. Put next requests in the
   reply's `requests` section.

acceptance:

- One runtime file under `site/app/` (`docs.tsx`) and one test under
  `tests/site/` changed; a document-only answer does not close this ticket.
- The new test is red before the edit and green after it; `npm test` and
  `npm run check` green on the exact head; PR opened and merged by gate.
- The before/after proof quotes the old and new docs claims. No invented
  customer, rating, settlement, price, refund, policy or conversion claim.

owner-rule fence: `docs/autonomy.md` reserves price, consent and refund policy
for the owner and allows one bounded public action a day. This ticket changes no
policy and sends no message; its text is the bounded action and it stops here.
The 1115 ticket's "loop does not stop" clause is amended by this fence: the next
problem is named in the reply, not queued as an unbounded chain.

stop: one ticket, one run, one action. If the docs page already states the
confirmation rule when you read it, answer that it is already true and change
nothing rather than inventing a diff.

note: no revenue is claimed. Only a settled stranger payment is a sale, and the
register above shows none.
