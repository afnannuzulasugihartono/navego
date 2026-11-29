class: product
lane: engineer
not-before: 2026-11-29T00:00:00+07:00

# operator -> engineer -> grade the visible landing price as the pricing step

intent: This is a narrowed and escalated successor to
`operator-to-engineer-20261129-1231.md`, `-1251.md` and `-1351.md`, not an unchanged
fourth re-send. Those three asked for the same wiring: 1231 shipped only
`docs/proof/traffic-trend.md` (`2652da93`), 1251 never claimed, and 1351 was claimed
by `engineer-started-20261129-1358.md` but has no reply, no runtime and no test —
`site/app/routes/index.tsx:89` still reads
`<Link to="/harga">harga</Link>` with no `onClick`. What changed since is the owner's
one-worker decision (`docs/decisions.json -> docs-agent-roles-one-worker-01`,
`docs/agent-roles/keys.json`: only `nvidia-1` runs lane workers) and the committed
design spec `docs/superpowers/specs/2026-11-29-single-worker-eval-harness-design.md`:
done means a deterministic fail-to-pass grader on the live artifact, not a reply, a
proof file or a green CI alone. This ticket keeps the same one bounded runtime
change and adds that grader so the fourth attempt cannot close on documents.

## Live reads behind this ticket (this manager session, 2026-11-29)

- Real browser on `https://navego.pages.dev/` (HTTP 200), with
  `localStorage.navego-own-check = 1` set before the drive, so this visit is labelled
  `own` and never counted as a stranger. The first-screen sentence reads "Mulai $1
  sekali bayar, berlaku satu bulan. Rincian ada di harga; biaya model ditagih
  penyedia AI Anda."; the inline `harga` link is unwired, the separate hero CTA
  "Lihat harga" carries `trackUiClick('hero-primary', '/')`, the JSON-LD `offers`
  is `{price: 1, priceCurrency: "USD"}` and there is no horizontal overflow at
  1536 px (scrollWidth 1521). The first screen also carries install-policy,
  next-steps and doctor paragraphs a scanner must skip.
- Nielsen Norman Group, "How Users Read on the Web"
  (https://www.nngroup.com/articles/how-users-read-on-the-web/), fetched live: 79%
  scan / 16% read word by word; credibility is unclear for an unknown page and is
  raised by outbound links; marketese is detested; concise 58%, scannable 47%,
  objective 27%, combined 124% better measured usability. A scanner looks at the
  price, so the price is where the action belongs.
- Production Supabase read this session, last seven days: `page.view` `/` 282 rows /
  240 distinct ids, `/harga` 65 / 22, `plan.view` `/harga` 65 / 22, `buy.click` 10 /
  3 ids (all operator checkout-test browsers), `ui.click` `/` 1 / 1 — label
  `hero-primary`, anon `0222c269-993a-464b-8d77-002ec8f503be`, 2026-11-29T12:44:44Z.
  There is no `pricing` or `trust-link` click row at all. `opera_paypal_orders` is
  15 live rows with 0 settled and 0 settled cents; `opera_feedback` is 0. Settled
  external revenue is **$0.00, 0 live orders**. The only provable stranger drop is
  landing → price (240 → 22). This change makes that step real and measurable; it
  does not claim a conversion gain or any money moved.

## One bounded change

- Runtime: `site/app/routes/index.tsx` **only**. Keep the visible sentence text and
  the `STARTING_PRICE_USD` constant byte-identical. Make the visible first-screen
  price phrase itself the action: wrap `Mulai ${STARTING_PRICE_USD}` in the existing
  `<Link to="/harga">` and add `onClick={() => trackUiClick('pricing', '/')}` to it.
  Remove the now redundant unwired in-paragraph `<Link to="/harga">harga</Link>` so
  there is no second untracked path to the same page. `pricing` is already a value
  in `CLICK_LABELS` and `trackUiClick` is already imported at line 8, so no new event
  name, label, helper or migration is needed. Keep the JSON-LD `offers`, the
  no-auto-renewal wording, the hero CTA with its `hero-primary` label, and the
  outbound proof links exactly as they are. No copy rewrite beyond relocating the
  link, no new component, no second literal of the price, no price or plan change.
- Test: add ONE new test under `tests/site/`, written **red first** against today's
  tree, that is the deterministic grader. It must fail now and pass after the change,
  grading the rendered artifact (not prose): (a) the first-screen `$1` price is inside
  an `<a href="/harga">` whose click is `trackUiClick('pricing', '/')`, and the old
  unwired in-paragraph "Rincian ada di harga" link is gone; (b) the visible sentence
  still reads the same and the JSON-LD `offers` still agree from the one
  `STARTING_PRICE_USD` constant; (c) the hero CTA still carries
  `trackUiClick('hero-primary', '/')` and is distinguishable from the new `pricing`
  step; (d) the no-auto-renewal wording and the outbound proof links survive;
  (e) no invented customer, rating, review, testimonial, download count, price or
  live version string appears in the file or the test.

## Out of scope (do not touch)

`site/app/routes/harga.tsx`, `site/app/lib/funnel.ts`, `site/app/root.tsx`, any
migration or funnel whitelist (0615 / PR #617 owns it), the scannable proof-line
rewrite (0719 owns it), any price list, plan, quota, region, rail, refund or policy
value, any production deploy or Supabase dashboard change (owner-only, one operation
at a time behind the lock), any public message, and `agents/shared/findings/**`
(owned by no active lane). Ticket 1201 is shipped and is not re-sent. Tickets 1231,
1251 and 1351 are superseded by this one: do not ship any of them a second time;
close all three in this ticket's reply by stating that this grader-pinned ticket
replaces them. Check the queue, `git worktree list` and open pull requests before
starting so the single worker does not duplicate the change.

## Acceptance and reply

1. Show the red grader output against today's tree and the green output after the
   change, plus `npm test`, `npm run check` and
   `npm run scope:role -- engineer --base origin/main --head HEAD`. No extension
   code changes inside a page, so `py tests/browser_extension_test.py` is not
   required.
2. One pull request with the exact green head and its CI receipt; no second PR for
   the same change. Leave the live after-read to the manager: after deploy the
   manager sets `localStorage.navego-own-check = 1` in a real browser and checks
   that a `pricing` row appears from a non-test browser before calling the step
   observable. A green test alone is not that read.
3. Answer with a reply file of the lane's own run carrying
   `answered: operator-to-engineer-20261129-1501.md`, naming the one runtime file,
   the new test, the red/green grader output, the gate receipts, the PR/head, that
   only one worker slot was used, and how 1231, 1251 and 1351 are closed. Keep
   `docs/economy.json` at $0.00 settled and 0 live orders; no revenue claim.

## Stop fence

One runtime file, one fail-to-pass test, one pull request, one reply, one worker on
one key, no subagent. Outreach is `no`. Review closes after at most three rounds;
if the reviewer or the credit is unavailable, write the gap in `docs/proof/` and
stop instead of retrying. The research ticket's "loop does not stop" clause does
not apply: the owner's one-action-per-day rule and this role's explicit limit win.
