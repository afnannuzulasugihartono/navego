# Traffic output — hourly baseline (2026-11-28)

This is the output the owner asked to see, not a count of pull requests. Read from `public.opera_funnel_events` with `date_trunc('hour', created_at)` over the last 24 hours.

Visitors per hour, oldest first (UTC):

```
16:00  5 ▁
17:00 12 ▄
18:00 13 ▄
19:00 23 █
20:00  8 ▂
21:00 19 ▇
22:00  9 ▃
23:00 15 ▅   (1 buy click — operator's own test)
00:00  7 ▂
01:00  9 ▃
02:00 14 ▅
03:00 10 ▃   (1 buy click — operator's own test)
04:00  8 ▂
05:00 11 ▃
06:00  5 ▁
07:00 13 ▄
08:00  4 ▁
09:00  4 ▁
10:00 13 ▄
11:00  9 ▃
12:00  9 ▃
13:00 11 ▃
14:00 22 █
15:00 14 ▅
16:00 10 ▃
```

Sparkline: `▁▄▄█▂▇▃▅▂▃▅▃▂▃▁▄▁▁▄▃▃▃█▅▃`

## What the output says

- Visitors fluctuate between 4 and 23 per hour, with no sustained climb.
- Only 0–3 visitors per hour reach the pricing page.
- Both buy clicks in the window belong to the operator's own tests; **stranger buyers = 0**.
- Settled external revenue = $0.00.

More commits or more automations do not move this graph. A change is effective only when the next hourly row rises **and** strangers reach pricing or buy. Until then the diagnosis stays open: undiscoverable site, unconvincing design, or an unmet trust requirement.

## Next measurement

After the next user-visible change, write a new row here with the same hour window and compare the sparkline. Do not call a change effective from CI alone.

## After the trust rail — measured 2026-11-28 17:31 UTC

The trust rail and behaviour signals were deployed in run `46168931215`. The next three hourly rows:

```
15:00 14 visitors, 0 pricing, 0 ui.click, 0 ui.scroll, 0 ui.dwell
16:00 14 visitors, 0 pricing, 0 ui.click, 0 ui.scroll, 0 ui.dwell
17:00 10 visitors, 0 pricing, 0 ui.click, 0 ui.scroll, 0 ui.dwell
```

Compared with the three hours before the deploy (14:00 22, 15:00 14, 16:00 10), there is **no measurable lift**. No stranger reached pricing in those three hours, no named button click, scroll or dwell was recorded from a visitor, and the support form produced **0 feedback issues** in the repository. Settled revenue stayed $0.00.

Conclusion: the trust rail is live but has not moved output. It is not called effective. The next gap in the audit register is `site_trust`, with the explicit question of whether the visitor never arrives or the design still fails to convince. The new behaviour signals will tell us which once a real visitor arrives.
## After the scannable proof line — deployed 2026-11-29 11:29 UTC

Deploy run `46257382707` on main head `6390fafd` put the two-sentence proof line above both buy grids live; the page HTML was read back from `https://navego.pages.dev/harga` and the old dense paragraph is gone. The three real links and the honest 2-of-5 result survived.

Funnel rows around the deploy (UTC, distinct anonymous browsers):

```
08:00  1 visitor, 0 pricing, 0 buy click
10:00  6 visitors, 1 pricing, 0 buy click
11:00  7 visitors at 11:25, 10 visitors at 11:34, 0 pricing, 0 buy click
```

The 11:00 hour was still open when this was written, so the rise from 7 to 10 is not evidence of an effect. No stranger reached pricing after the deploy, no buy click happened, and settled revenue is still $0.00 with 0 live orders. **The change is live, not proven effective.** The next measurement is the same three hourly rows after 14:00 UTC: if pricing stays at zero, the problem is arrival or the price decision, not the density of the proof paragraph.
## After the price-page decision step — deployed 2026-11-29 11:45–11:48 UTC

Migration `20261129070000_opera_funnel_ui_steps.sql` was applied in run `46258782517` and the price-page handlers shipped in run `46258876859`. The live bundle carries the `pricing` and `trust-link` click labels, and `pg_proc.prosrc` for `opera_funnel_record` admits all three declared `ui.%` names.

Before the migration there were **0** `ui.%` rows in the funnel. From 11:45 to 11:49 UTC the live table recorded **12 `ui.dwell` rows from 3–4 anonymous browsers**, one `plan.view` browser and no `ui.click` row. The previously invisible engagement step is now measurable. It is not money: settled revenue stays $0.00 with 0 live orders, and no stranger reached a buy click in that window.

The next measurement is whether a stranger who clicks a plan card or the proof block reaches `plan.view` and a settled payment. If `ui.click` stays at zero while `ui.dwell` rises, the price page holds attention but does not invite the click; that is the next bounded question for the operator lane.
## Landing price — live 2026-11-29 12:02 UTC

The first screen now shows `Mulai $1 ...` from the same constant as the structured offer (deploy `46260441713`). Before the change the amount existed only in JSON-LD. No revenue claim: settled external revenue is still $0.00 with 0 live orders. The measured drop-off remains landing `/` 240 browsers → `/harga` 22 browsers in seven days; the next read is whether that gap moves.
## Live click/scroll proof — 2026-11-29 12:44 UTC

A real browser was driven from `/` to `/harga` by clicking `Lihat harga`. The live funnel recorded `ui.click` on `/` (`label: hero-primary`), `ui.scroll` depth 25 on both `/` and `/harga`, and `ui.dwell` rows. The earlier zeros were absence of interaction, not a wiring defect. No root.tsx ticket is opened on that evidence. $0.00 settled, 0 live orders.
## Actor split — live 2026-11-29 13:0x UTC

Deploy `46268098422` put `meta.actor` on every new funnel event. A browser driven by us first set `localStorage.navego-own-check = 1`, then loaded `/harga`; the live rows are `actor: own` for `plan.view` and `page.view` on `/harga`. A separate `actor: visitor` row arrived in the same five minutes from an unmarked browser. Older rows remain `unlabelled` and cannot be relabelled.

The read that separates them:

```
select coalesce(meta->>'actor','unlabelled') as actor, name, path, count(*)
from public.opera_funnel_events
where created_at > now() - interval '24 hours'
group by 1,2,3 order by 1,4 desc;
```

`own` = our verification driver (flagged), `crawler` = webdriver or known bot user-agent, `visitor` = everything else, `unlabelled` = written before the deploy. Settled revenue is unchanged at $0.00 with 0 live orders.
## What the 26–27 Nov boom actually was

Hourly `page.view` on 26 Nov rose and fell all day, and `landing` and `dashboard` counts were nearly identical hour by hour. The anon-id overlap proves the shape:

```
day      landing  dashboard  same browser on both
25 Nov       20         19                      19
26 Nov      100         94                      94
27 Nov       61        194                      53
28 Nov        4        218                       1
29 Nov        2        175                       1
```

On 26 Nov, 94 of 100 landing browsers also opened `/dashboard` the same day. Organic visitors do not do that at 94%. It was our own verification loop: each worker session starts a fresh browser, opens `/`, then `/dashboard`, and gets pushed to `/masuk` when signed out. The count tracked commit volume (22 → 88 → 112 → 150 per day), not customers.

One public GitHub comment went out on 26 Nov at 03:56 UTC and the homepage was rebuilt on 27 Nov, but neither explains a 94% same-browser overlap. From 28 Nov the agents stopped driving the landing page, so it fell to 4; `/dashboard` stayed high because app pages were still being opened.

Conclusion: the boom was self-generated measurement traffic. No stranger reached a settled payment. The new `meta.actor` label prevents this class of self-count going forward; historical rows stay `unlabelled`.