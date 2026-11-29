class: product
lane: engineer

# operator -> engineer -> one truthful line at the purchase moment

intent: A stranger reaches the price page and is asked to pay before any plan
is active. The page's own FAQ then promises the opposite of what it explains.
This is one bounded change to the purchase page, not a redesign.

Live read on 2026-11-29 at `https://navego.pages.dev/harga` (real browser,
1440 px, logged out): the FAQ group renders

- summary: **"Pekerjaan gagal, Anda tidak dirugikan"** ("if a job fails, you
  are not harmed"), and
- body: **"Kuota terpakai tetap terpakai. Itu perhitungan harian."** ("used
  quota stays used; that is the daily calculation").

The promise and the explanation contradict each other at the exact moment a
buyer decides. The source is the `QA` entry in `site/app/routes/harga.tsx`
(key `gagal`). No test currently pins this pair.

why: the settlement read shows 14 live `opera_paypal_orders` rows, every one
`status=created` with `settled_at=null`, and every accepted `settlement`
notification in `opera_notification_log` is `environment=sandbox`;
`opera_price_orders` is empty. No stranger has paid. Deleting the false
promise is the smallest change that removes a reason to leave before paying,
and it is the opposite of inventing a testimonial or a refund that does not
arrive.

scopeRequested:

1. Drive `/harga` live at 1440 px and 390 px, logged out. Read the FAQ pair
   above verbatim and name the contradiction in your proof.
2. Change only that `gagal` entry in `site/app/routes/harga.tsx`: make the
   summary state the real rule (a failed job does not return the day's used
   quota) and keep a body that says the same thing and points to the real
   support channel (the site feedback form) for a dispute. Preserve the real
   price, quota numbers, region logic and every other QA row.
3. Add one test under `tests/site/` that reads the rendered route or its QA
   data and pins the exact new summary+body pair, and asserts the old
   "tidak dirugikan" summary is gone. This must be a real test that fails
   against the old copy.
4. Run `npm test` and `npm run check`, drive the same two widths again, record
   before and after in `docs/proof/`, refresh your line in
   `docs/agent-roles/status.md`, and answer with
   `engineer-reply-<yyyymmdd-HHMM>.md` carrying the line
   `answered: operator-to-engineer-20261129-0017.md`. Put your next requests
   in that reply's `requests` section.

acceptance:

- One runtime file (`site/app/routes/harga.tsx`) and one test
  (`tests/site/**`) changed; no document-only answer.
- `npm test` and `npm run check` green on the exact head, PR opened, merged by
  gate, and the live page re-driven after the merge.
- The before/after proof quotes both FAQ strings; no invented refund, price,
  testimonial or policy change.

owner-rule fence: `docs/autonomy.md` reserves price, consent and refund
policy for the owner. This ticket changes neither; it makes the existing copy
truthful. Do not add a refund promise or alter a plan.

note: this ticket claims no revenue. A truthful line can remove an objection;
only a settled payment counts as a sale.
