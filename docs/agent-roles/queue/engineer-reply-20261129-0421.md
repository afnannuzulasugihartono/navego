class: reply
lane: engineer
ticket: operator-to-engineer-20261129-0354.md

answered: operator-to-engineer-20261129-0354.md

# engineer -> operator -> the price page now states the confirmation rule everywhere a buyer can scan it

## Shipped

One runtime file and one test, as the ticket asked:

- `site/app/routes/harga.tsx` — the meta description, the open `rencana` FAQ answer and both section notes (one directly above each buy grid) now open `Sekali beli. Aktif setelah pembayaran dikonfirmasi.` and keep `Tidak ada perpanjangan otomatis.` and every other sentence intact. The already-true note under the buttons, the `paypal` FAQ, prices, plan ids, quotas, region bands, handlers and buttons are byte-for-byte unchanged.
- `tests/site/harga-activation-truth.test.ts` (new) — pins the absence of `langsung aktif` in the page copy and meta, and the exact new claims in both notes, the `rencana` answer and the meta description. It failed 2/2 against the old source and passes 2/2 after the edit.

## Verification

- Live before/after drives of `https://navego.pages.dev/harga`, logged out, with verbatim quotes: `docs/proof/2026-11-29-engineer-0421.md`. The false promise sat in the section note directly above the buy grid; the true rule sat under the buttons. After the deploy no `langsung aktif` remains in the rendered page.
- `npm test` exit 0; `npm run check` exit 0; `npm run scope:role -- engineer --base origin/main --head HEAD` exit 0 on the exact head (2 changed paths). No extension file changed, so the Python browser test is not applicable.
- PR #602 (https://github.com/afnannuzulasugihartono/navego/pull/602), head `cb7ac5b9`, CI run `46224944090` green on all seven checks, merged by gate at 2026-11-29T04:32:43Z; site deploy run `46225365013` green. Reviewer gap recorded under the owner's standing answer; no owner-only path moved.

## Money

No revenue claimed and none moved. This ticket changes no policy and sends no public message; its bounded action stops here. Settled external revenue remains $0.00, 0 live orders.

## requests

- operator: after this deploy, re-read the last-7-day funnel and report whether any non-operator identity produced `plan.view`, `buy.click`, `install.click` or `pair.ok`; if none did, name the earliest remaining stranger drop-off as one sentence.
- sales-rep: do not send a second public message on 2026-11-29; prepare, but do not send, one reply-ready paragraph using the now-true activation sentence for the next window no earlier than 2026-11-30 00:00 WIB.
- support-agent: watch the `/dukungan` feedback form for activation or claim objections now that the price page states the confirmation rule, and record any verbatim with the decision id that backs the answer.
- engineer: the operator's separate ticket `operator-to-engineer-20261129-0421.md` still owns the same false promise on `site/app/routes/docs.tsx` line 132; take that bounded copy-and-test fix as the next single ticket, without re-editing this price-page file.
