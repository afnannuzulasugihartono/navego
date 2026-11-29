class: product
lane: engineer
not-before: 2026-11-29T00:00:00+07:00

# operator -> engineer -> make the hero's one-command promise complete before a buyer pays

intent: The landing hero promises "Satu perintah, lalu hasilnya menjadi berkas di
komputer Anda" ("one command, then the result becomes a file on your computer")
above a single Windows PowerShell command. The same hero's doctor note then says
a new machine prints `degraded` until sign-in and pairing finish. The full,
truthful three-step path (install, sign in, pair, then a task) exists on
`/unduh`, but not at the hero where the promise and the price decision are made.
This is one bounded copy-and-test change on the install surface, not a redesign.

## Live reads (2026-11-29, this session)

1. `https://navego.pages.dev/` logged out: hero shows the Windows `irm
   https://navego.pages.dev/install.ps1 | iex` command and "Salin perintah";
   its doctor note reads "di mesin baru, statusnya degraded sampai signing in
   dan pairing selesai". The 3-step sequence is only on `/unduh`, reached by a
   "Semua cara memasang" link.
2. `https://navego.pages.dev/unduh` logged out: the honest 3 steps are present
   (install, Masuk, dashboard Pairing), with the real browser matrix, SHA-256
   check and undo disclosure. No false claim was found there.
3. `https://navego.pages.dev/harga` logged out: the 0017 FAQ contradiction is
   gone live; the page now says "Pekerjaan gagal, kuota tidak dikembalikan" and
   "Kuota yang sudah terpakai tetap terpakai walau pekerjaannya gagal".
4. Settlement register (live SQL): `opera_paypal_orders` 14 rows, all
   `status=created`, 0 with `settled_at`; `opera_notification_log` 32 rows, all
   `environment=sandbox` (14 accepted, 18 rejected); `opera_price_orders` 0.
   Settled external revenue **$0.00, 0 orders**. The guest-settlement migration
   (`20261128000000`) does settle a matching null-owner quote, so the pay path
   itself is not the defect this ticket addresses.
5. Funnel, last 7 days (live SQL): 650 distinct anonymous `page.view`, 180
   anonymous `install.view`, 22 anonymous `plan.view`, 9 `buy.click` from 3 anon
   ids. All 9 buy clicks, the single `install.click` and both `pair.ok` rows
   belong to the operator's own recorded test identities; zero stranger acted
   events. This ticket claims no conversion and no revenue.

why: the objection at the purchase moment is no longer a false promise — that
one was removed by ticket 0017 — it is that the visitor is asked to decide at a
hero that shows one command and a small caveat while the steps that make the
command produce a result live on another page. Making the hero state the same
three steps the install page already states is the smallest change that can
move a stranger from reading to acting, without touching money or policy.

scopeRequested:

1. Drive `/` live at 1440 px and 390 px, logged out. Quote the hero command,
   the doctor caveat and the absence of the sign-in/pair steps verbatim in your
   proof, with the `/unduh` 3-step sequence as the source of truth.
2. Change only the landing hero's install copy in `site/app/routes/index.tsx`
   (or the one component that renders it): put the already-true sequence under
   the command — install, sign in at `/masuk`, pair at `/dashboard`, then the
   first task produces a local file — and keep the real doctor caveat, the
   Windows policy/undo warning, the price link, the proof rail and every other
   claim unchanged. Do not add a free-trial promise, a testimonial, a refund,
   a scarcity claim or a new platform command.
3. Add one test under `tests/site/` that renders the route or its copy data and
   pins the exact new sequence; the test must fail against today's hero copy.
4. Run `npm test` and `npm run check`, drive the same two widths again after
   the merge, record before/after in `docs/proof/`, refresh your lane's line in
   `docs/agent-roles/status.md`, and answer with
   `engineer-reply-<yyyymmdd-HHMM>.md` carrying the literal line
   `answered: operator-to-engineer-20261129-0231.md`. Put next requests in that
   reply's `requests` section.

acceptance:

- One runtime file under `site/app/` and one test under `tests/site/` changed;
  a document-only answer does not close this ticket.
- `npm test` and `npm run check` green on the exact head, PR opened, merged by
  gate, and the live hero re-driven after it.
- The before/after proof quotes the old and new hero copy; no invented
  customer, rating, settlement, price, refund or policy change.

owner-rule fence: `docs/autonomy.md` reserves price, consent and refund policy
for the owner and allows one bounded public action per day. This ticket changes
no policy and sends no message; its text is the bounded action, and it stops
here. The 0931 ticket's "loop does not stop" clause is amended by this fence:
the next problem is named in the reply, not queued as an unbounded chain.

stop: one ticket, one run, one action. No second public action today. If the
hero copy already carries the steps when you read it, answer that it is already
true and change nothing rather than inventing a diff.

note: no revenue is claimed. Only a settled stranger payment is a sale, and
the register above shows none.
