# Single-worker eval harness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the retired four-lane agent fleet with one worker driven by a deterministic define → build → verify → close workflow whose definition of done is the live website artifact.

**Architecture:** A task contract carries the user-visible outcome and its graders. An orchestrator refuses to start without a validator-checked grader, gives the work to the single enabled slot, and grades the deployed DOM/state plus a short scan rubric. The old role files, generated agents, registry, keys and their gates are removed in the final task.

**Tech Stack:** TypeScript (Node 22 type stripping), `node:test`, existing site Playwright harness, git worktrees, existing `npm test` / `npm run check` / `roles:check` gates.

**Spec:** `docs/superpowers/specs/2026-11-29-single-worker-eval-harness-design.md`

## Global Constraints

- Exactly one credential slot runs lane workers: `nvidia-1`; the other slots stay `runsLaneWorkers: false`.
- No document, reply, pull request or CI result marks a task done by itself.
- A task is done only when the deterministic grader for its surface and the five-second first-use rubric both pass on the real artifact — website, extension, MCP server, CLI, hosted function or shared core.
- Maximum three attempts; the fourth failure blocks the row with the exact failed assertion.
- A reply must be committed in the same pull request as the runtime change.
- No subagent, no new public action, no price/policy change, no payment capture, no owner-only file touched without written owner approval.
- Agent bookkeeping is deleted; runtime source, tests, migrations and product docs authored by agents are kept because they are the product.
- Existing protection gates (`gates.lock`, `tests/helpers/boundary-locks.ts`, role scopes, research gate, decision register) are re-pinned with a reason in the same commit if this plan moves them; they are never silently weakened.

## Review Focus

- Live URL answers HTTP 200 but renders the old DOM: grader must fail on the exact assertion, not on response status — pinned in Task 4.
- Required text is present but the page overflows horizontally at 375px: grader must fail — pinned in Task 4.
- Task has no grader command: orchestrator must refuse to start — pinned in Task 2.
- Worker writes a reply but leaves it untracked: task must not close — pinned in Task 3.
- Worker fails three times: row is `blocked` with the last assertion and no fourth dispatch — pinned in Task 2.

---

### Task 1: Task contract and validator

**Files:**
- Create: `scripts/dev/agent-fleet/task-contract.ts`
- Create: `tests/tooling/task-contract.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `export type Surface = 'website' | 'extension' | 'mcp-server' | 'local-cli' | 'hosted-function' | 'shared-core'`; `export interface TaskContract { id: string; surface: Surface; outcome: string; firstUse: string[]; grader: string[]; reference: string; maxAttempts: number }`; `export const validateContract = (value: unknown): { ok: boolean; reasons: string[] }`.

- [ ] **Step 1: Write the failing test**

```ts
const good: TaskContract = {
  id: '20261129-first-screen-price',
  surface: 'website',
  outcome: 'price, action and one proof visible without scroll',
  firstUse: ['Mulai $1', 'Lihat harga', 'Bukti yang bisa dicek'],
  grader: ['npm test -- tests/site/landing-price.test.ts'],
  reference: 'https://navego.pages.dev/',
  maxAttempts: 3,
};
assert.deepEqual(validateContract(good), { ok: true, reasons: [] });
assert.equal(validateContract({ ...good, grader: [] }).ok, false);
assert.equal(validateContract({ ...good, firstUse: [] }).ok, false);
assert.equal(validateContract({ ...good, maxAttempts: 4 }).ok, false);
assert.equal(validateContract({ ...good, reference: '' }).ok, false);
assert.equal(validateContract({ ...good, surface: 'dashboard' }).ok, false);
```

- [ ] **Step 2: Run the test to verify it fails** — `node --test tests/tooling/task-contract.test.ts`, expect "validateContract is not a function".
- [ ] **Step 3: Implement `validateContract`** in `scripts/dev/agent-fleet/task-contract.ts`: require a non-empty id, outcome, `firstScreen` (1–5 strings), `grader` (≥1 command), an openable `https://` reference URL, and `maxAttempts === 3`.
- [ ] **Step 4: Run the test to verify it passes** — expect 5/5 pass.
- [ ] **Step 5: Commit** — `git add ... && git commit -m "feat: task contract with deterministic validator"`.

### Task 2: Orchestrator workflow and stop conditions

**Files:**
- Create: `scripts/dev/agent-fleet/orchestrator.ts`
- Modify: `scripts/dev/agent-fleet/handoff.ts`
- Test: `tests/tooling/orchestrator.test.ts`

**Interfaces:**
- Consumes: `TaskContract`, `validateContract` from Task 1; `QueueSnapshot`, `Evidence` from `watch.ts`.
- Produces: `export type Gate = 'defining' | 'building' | 'verifying' | 'done' | 'blocked'`; `export const advance = (contract: TaskContract, state: { attempts: number; lastFailure: string | null; graderPassed: boolean }): { gate: Gate; reason: string | null }`.

- [ ] **Step 1: Write the failing test**

```ts
assert.deepEqual(advance(contract, { attempts: 0, lastFailure: null, graderPassed: false }), { gate: 'defining', reason: null });
assert.equal(advance({ ...contract, grader: [] }, { attempts: 0, lastFailure: null, graderPassed: false }).gate, 'defining');
assert.equal(advance(contract, { attempts: 0, lastFailure: 'overflow at 375px', graderPassed: false }).gate, 'building');
assert.equal(advance(contract, { attempts: 3, lastFailure: 'overflow at 375px', graderPassed: false }).gate, 'blocked');
assert.equal(advance(contract, { attempts: 3, lastFailure: 'overflow at 375px', graderPassed: false }).reason, 'overflow at 375px');
assert.equal(advance(contract, { attempts: 2, lastFailure: null, graderPassed: true }).gate, 'done');
assert.equal(advance(contract, { attempts: 2, lastFailure: null, graderPassed: false }).gate, 'verifying');
```

- [ ] **Step 2: Run the test to verify it fails** — `node --test tests/tooling/orchestrator.test.ts`, expect "advance is not a function".
- [ ] **Step 3: Implement `advance`** in `scripts/dev/agent-fleet/orchestrator.ts`; wire `handoff.ts` to call `validateContract` before dispatch and `advance` before it marks a ticket closed. No peer agent is started.
- [ ] **Step 4: Run the test and `npm test` to verify they pass** — expect green, including the existing claim/active-lane tests.
- [ ] **Step 5: Commit** — `git add ... && git commit -m "feat: orchestrator gates with three-attempt stop"`.

### Task 3: Board columns and observer

**Files:**
- Modify: `scripts/dev/agent-fleet/watch.ts` (`LoopRow`, `renderState`)
- Modify: `scripts/dev/agent-fleet/handoff.ts` (write gate fields)
- Test: `tests/tooling/agent-loop.test.ts`

**Interfaces:**
- Consumes: `Gate` from Task 2.
- Produces: `LoopRow` gains `gate: Gate`, `liveUrl: string | null`, `lastFailure: string | null`, `attempts: number`; `renderState` emits four extra table columns.

- [ ] **Step 1: Write the failing test**

```ts
const row = classify(readQueue(dir), evidence(), NOW)[0];
assert.equal(row?.gate, 'building');
assert.equal(row?.attempts, 1);
assert.match(renderState([row!]), /\| gate \| live URL \| last failed \| attempts \|/);
```

- [ ] **Step 2: Run the test to verify it fails** — `node --test tests/tooling/agent-loop.test.ts`.
- [ ] **Step 3: Implement the fields and the new table columns** in `watch.ts`; `handoff.ts` writes them from `advance` and the contract.
- [ ] **Step 4: Run the test and `npm test` to verify they pass** — expect green.
- [ ] **Step 5: Commit** — `git add ... && git commit -m "feat: board shows gate, live URL and last failure"`.

### Task 4: Website grader

**Files:**
- Create: `scripts/dev/agent-fleet/grade-website.ts`
- Create: `tests/tooling/grade-website.test.ts`

**Interfaces:**
- Consumes: `TaskContract` from Task 1.
- Produces: `export const gradeWebsite = async (html: string, contract: TaskContract): Promise<{ passed: boolean; failures: string[] }>`.

- [ ] **Step 1: Write the failing test against a fixture HTML string**

```ts
const ok = await gradeWebsite('<h1>Mulai $1</h1><a href="/harga">Lihat harga</a><p>Bukti yang bisa dicek</p>', contract);
assert.deepEqual(ok, { passed: true, failures: [] });
const stale = await gradeWebsite('<h1>Harga</h1>', contract);
assert.ok(stale.failures.includes('missing: Mulai $1'));
assert.equal(stale.passed, false);
const overflow = await gradeWebsite(htmlWithOverflow, contract);
assert.ok(overflow.failures.some((f) => f.includes('375px')));
```

- [ ] **Step 2: Run the test to verify it fails** — `node --test tests/tooling/grade-website.test.ts`.
- [ ] **Step 3: Implement `gradeWebsite`**: parse the supplied HTML, assert every `firstScreen` string is present inside the first screen region, assert no `style` or class indicates horizontal overflow at 375px, and return the exact missing/overflow messages. The caller supplies the HTML fetched from `contract.referenceUrl`; the function performs no network call.
- [ ] **Step 4: Run the test and `npm test` to verify they pass** — expect green.
- [ ] **Step 5: Commit** — `git add ... && git commit -m "feat: outcome-based website grader"`.

### Task 5: Worker prompt and the five-second rubric

**Files:**
- Modify: `scripts/dev/agent-fleet/dispatch.ts` (`buildPrompt`)
- Modify: `tests/tooling/agent-dispatch.test.ts`
- Create: `docs/five-second-rubric.md` (three questions: price, click target, proof — answerable in five seconds from the first screen)

**Interfaces:**
- Consumes: `TaskContract` from Task 1; `Gate` from Task 2.
- Produces: `buildPrompt` no longer tells the worker to read a role file; it embeds the contract, its grader commands, and the rubric path.

- [ ] **Step 1: Write the failing test**

```ts
assert.doesNotMatch(prompt, /read your role file/);
assert.match(prompt, /five-second rubric/);
assert.match(prompt, /first screen/);
assert.match(prompt, /committed in the same pull request/);
```

- [ ] **Step 2: Run the test to verify it fails** — `node --test tests/tooling/agent-dispatch.test.ts`.
- [ ] **Step 3: Implement the prompt change** in `dispatch.ts`; write the rubric document at `docs/five-second-rubric.md`.
- [ ] **Step 4: Run the test and `npm test` to verify they pass** — expect green.
- [ ] **Step 5: Commit** — `git add ... && git commit -m "feat: task-based worker prompt and five-second rubric"`.

### Task 6: Retire agent bookkeeping

**Files:**
- Delete: `docs/agent-roles.md`, `docs/agent-roles/**`, `docs/research/agent-roles.md`, `.opencode/agents/*.md`, `.claude/agents/**`, `scripts/dev/generate-agent-roles.ts`, `scripts/verify/role-scope.ts`, `tests/tooling/agent-roles.test.ts`, `tests/tooling/handoff-active-lanes.test.ts`, `tests/tooling/agent-fleet-fallback.test.ts`, `tests/tooling/agent-fleet-message.test.ts`, and the queue/reply/proof/audit/finding artifacts produced by peer-lane runs.
- Keep: runtime source, tests, migrations and product docs authored by agents — they are the product, not bookkeeping.
- Modify: `scripts/dev/agent-fleet/*.ts` to import from `orchestrator.ts` instead of the registry; `package.json` to drop `roles:check`; `.github/workflows/ci.yml` to drop the role step; `docs/automations.md` to record the retired watchers; `docs/decisions.json` to add the retirement decision with user source; `gates.lock` and `tests/helpers/boundary-locks.ts` to re-pin the removed role bytes with the reason in the commit message.
- Test: `npm test`, `npm run check`, `python tests/browser_extension_test.py`, `node scripts/dev/agent-fleet/handoff.ts` (must exit without spawning a session).

**Interfaces:**
- Consumes: Tasks 1–5.
- Produces: one worker, no role files, no peer lanes, board rows from Task 3, prompt from Task 5.

- [ ] **Step 1: Write the failing test** in `tests/tooling/retired-roles.test.ts`:

```ts
assert.equal(existsSync('docs/agent-roles'), false);
assert.equal(existsSync('.opencode/agents'), false);
assert.doesNotMatch(readFileSync('package.json', 'utf8'), /roles:check/);
assert.match(readFileSync('docs/automations.md', 'utf8'), /retired/);
```

- [ ] **Step 2: Run the test to verify it fails** — `node --test tests/tooling/retired-roles.test.ts`.
- [ ] **Step 3: Delete the files and update the gates, scripts and decision register listed above.** Keep `docs/five-second-rubric.md` from Task 5. Pause the external handoff/watchdog automations through the harness after this commit lands, not before.
- [ ] **Step 4: Run `npm test`, `npm run check`, `python tests/browser_extension_test.py`, and a dry handoff** — all green; handoff prints `{ "started": [], "reason": "one worker, no peer lanes" }`.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "refactor: retire agent roles, keep one graded worker (gates re-pinned: role files removed by owner request)"`.

### Task 7: Repo naming and structure cleanup

**Files:**
- Rename across `site/`, `extension/`, `local/`, `shared/`, `hosted/`, `scripts/`, `tests/`, `docs/` to kebab-case where names contain mixed case, spaces or legacy lane prefixes.
- Move evidence files to `docs/proof/YYYY-MM-DD-<surface>-<topic>.md`.
- Modify every import, script path, gate and documentation link that names a moved file.

**Interfaces:**
- Consumes: Tasks 1–6 tree.
- Produces: one naming convention; `gates.lock` and `tests/helpers/boundary-locks.ts` re-pinned in the same commit with the rename reason.

- [ ] **Step 1: Write the failing test** in `tests/tooling/repo-structure.test.ts`:

```ts
assert.doesNotMatch(join(dir, file), /[A-Z_ ]/);
assert.match(relative proof path, /^docs\/proof\/\d{4}-\d{2}-\d{2}-[a-z-]+\.md$/);
assert.equal(brokenImportCount, 0);
```

- [ ] **Step 2: Run the test to verify it fails** — `node --test tests/tooling/repo-structure.test.ts`.
- [ ] **Step 3: Apply renames and update all references, gates and the decision register.** Do not change behavior in this task.
- [ ] **Step 4: Run `npm test`, `npm run check`, `roles:check`-equivalent gates, and the browser test** — all green after re-pinning.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "chore: normalize repo naming and structure (gates re-pinned: paths renamed)"`.
