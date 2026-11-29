# Site copy and surface redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove redundant copy across every Navego site surface and give each surface one first-use result through a single canonical copy source.

**Architecture:** `site/app/data/copy.ts` holds one canonical sentence per idea; routes import it instead of restating it. Landing, login, pricing, feature, download, guide, docs and article pages keep one purpose each; the dashboard stays an app shell with state first. The one-worker graded harness supplies the contract and grader for each surface.

**Tech Stack:** React Router v7, TypeScript strict, existing `tests/site`, graded harness (`scripts/dev/agent-fleet/run.ts`).

**Spec:** `docs/superpowers/specs/2026-11-29-single-worker-eval-harness-design.md` plus owner-approved chat design 2026-11-30.

## Global Constraints

- First screen ≤ 111 words; one idea per block; objective language; inverted pyramid.
- Price, plan, quota, region, rail, refund, policy and funnel events are unchanged.
- No new public action, no payment claim, no invented social proof.
- Every new literal copy string lives once in `site/app/data/copy.ts`.
- Keep `meta()` descriptions truthful and aligned with the visible first screen.

## Review Focus

- Login with `?next=/harga` must keep the chosen plan after sign-in — pinned by existing journey tests.
- Dashboard signed-out state must not show account data — pinned by existing site-session tests.
- Landing price string must stay `Mulai $1` from one constant — pinned by landing-price tests.
- Removing paragraphs must not remove structured data or proof links — pinned by structured-data and site tests.
- Non-Indonesian locales must not keep stale translated duplicates — pinned by locale tests.

---

### Task 1: Canonical copy source

**Files:**
- Create `site/app/data/copy.ts`
- Test `tests/site/copy-single-source.test.ts`

**Interfaces:**
- Produces: `export const COPY = { productLine, priceLine, proofLine, firstAction, steps: string[] } as const`.

- [ ] **Step 1: Write the failing test** asserting `COPY` exports non-empty strings, `priceLine` contains `STARTING_PRICE_USD` reference name, and no `productLine` literal is duplicated in any route file.
- [ ] **Step 2: Run it** — expect FAIL (module missing).
- [ ] **Step 3: Implement `COPY`** in `site/app/data/copy.ts` with the exact canonical sentences from the approved design.
- [ ] **Step 4: Run test and `npm test`** — expect green.
- [ ] **Step 5: Commit** — `feat: one canonical copy source for the site`.

### Task 2: Landing first screen

**Files:** Modify `site/app/routes/index.tsx`. Test `tests/site/landing-first-screen.test.ts`.

**Interfaces:** Consumes `COPY` from Task 1.

- [ ] **Step 1: Write failing test** asserting hero contains `COPY.productLine`, `COPY.priceLine`, one CTA, and three proof links; and that the hero has ≤ 111 words and no repeated paragraph.
- [ ] **Step 2: Run it** — expect FAIL.
- [ ] **Step 3: Replace the hero lede and trust-rail duplicate sentences with `COPY` values; keep install command, proof image and funnel events byte-identical.**
- [ ] **Step 4: Run test and `npm test`** — expect green.
- [ ] **Step 5: Commit** — `refactor: landing first screen uses one canonical copy`.

### Task 3: Login surface

**Files:** Modify `site/app/routes/masuk.tsx`. Test `tests/site/login-first-screen.test.ts`.

**Interfaces:** Consumes `COPY.firstAction`.

- [ ] **Step 1: Write failing test** asserting one heading, three sign-in paths, one return-to line, no pricing paragraph and no docs paragraph in the first screen.
- [ ] **Step 2: Run it** — expect FAIL.
- [ ] **Step 3: Delete the redundant note paragraphs; keep provider links, magic link, status, session proof and `next` redirect unchanged.**
- [ ] **Step 4: Run test and `npm test`** — expect green.
- [ ] **Step 5: Commit** — `refactor: login first screen states one action`.

### Task 4: Pricing and supporting pages

**Files:** Modify `site/app/routes/harga.tsx`, `fitur.tsx`, `unduh.tsx`, `panduan-mcp-chrome-login.tsx`, `docs.tsx`, `artikel*.tsx`. Test `tests/site/supporting-copy.test.ts`.

**Interfaces:** Consumes `COPY` from Task 1.

- [ ] **Step 1: Write failing test** asserting no route repeats `COPY.productLine` or `COPY.proofLine` as a literal, and each page has one CTA.
- [ ] **Step 2: Run it** — expect FAIL.
- [ ] **Step 3: Replace repeated intro/proof paragraphs with `COPY` references; keep prices, proof links, structured data and CTA labels intact.**
- [ ] **Step 4: Run test and `npm test`** — expect green.
- [ ] **Step 5: Commit** — `refactor: one voice across pricing and support pages`.

### Task 5: Dashboard app shell

**Files:** Modify `site/app/routes/dashboard.tsx`. Test `tests/site/dashboard-shell.test.ts`.

**Interfaces:** Consumes `COPY.firstAction` only for the primary action label.

- [ ] **Step 1: Write failing test** asserting signed-out dashboard shows state prompt only, and no marketing paragraph appears in any panel.
- [ ] **Step 2: Run it** — expect FAIL.
- [ ] **Step 3: Consolidate repeated "Lihat paket"/marketing notes into one state line; keep all state, pairing, plan and history panels unchanged.**
- [ ] **Step 4: Run test and `npm test`** — expect green.
- [ ] **Step 5: Commit** — `refactor: dashboard stays an app shell`.

### Task 6: Graded harness verification

**Files:** Create contracts under `scripts/dev/agent-fleet/contracts/`. Test existing `run.test.ts` plus the full suite.

**Interfaces:** Consumes `runContract` from `scripts/dev/agent-fleet/run.ts`.

- [ ] **Step 1: Write one contract per surface** (`landing`, `login`, `pricing`, `dashboard`) with `firstUse` strings from `COPY`.
- [ ] **Step 2: Run `node scripts/dev/agent-fleet/run.ts <contract>` for each** — expect gate `done` for static pages; dashboard uses a harness result file.
- [ ] **Step 3: Run `npm test`, `npm run check`, browser test** — all green.
- [ ] **Step 4: Commit** — `chore: grade each surface with the one-worker harness`.
