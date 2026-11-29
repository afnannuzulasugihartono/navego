// @last-edited: 2026-11-28 UTC+7.
// @title: fallback runner - a stopped lane session is retried on the next model, not left as a dead ticket.
// @state: failing before scripts/dev/agent-fleet/fallback.ts exists, passing after it.
// @dependencies: node:test, node:assert, scripts/dev/agent-fleet/fallback.ts.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runWithFallback, type AttemptPlan } from '../../scripts/dev/agent-fleet/fallback.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));

const plan: AttemptPlan = {
  cli: 'opencode',
  models: ['opencode/hy4-flash-free', 'nvidia1/minimaxai/minimax-m3.1-flash'],
  argsForModel: (model) => ['run', '--model', model, '--format', 'json']
};

test('a clean first run never touches the fallback', async () => {
  const calls: string[] = [];
  const result = await runWithFallback(plan, async (_cli, args) => {
    calls.push(String(args[2]));
    return 0;
  });
  assert.deepEqual(calls, ['opencode/hy4-flash-free']);
  assert.equal(result.attempts, 1);
  assert.equal(result.model, 'opencode/hy4-flash-free');
});

test('a stopped session is retried on the next model', async () => {
  const calls: string[] = [];
  const result = await runWithFallback(plan, async (_cli, args) => {
    calls.push(String(args[2]));
    return calls.length === 1 ? 1 : 0;
  });
  assert.deepEqual(calls, ['opencode/hy4-flash-free', 'nvidia1/minimaxai/minimax-m3.1-flash']);
  assert.equal(result.attempts, 2);
  assert.equal(result.model, 'nvidia1/minimaxai/minimax-m3.1-flash');
});

test('every model failing is reported, not hidden as success', async () => {
  const result = await runWithFallback(plan, async () => 7);
  assert.equal(result.attempts, 2);
  assert.equal(result.exitCode, 7);
  assert.equal(result.model, 'nvidia1/minimaxai/minimax-m3.1-flash');
});
test('the roster prefers the personal free model and keeps one keyed fallback', () => {
  const roster = JSON.parse(fs.readFileSync(path.join(root, 'docs/agent-roles/keys.json'), 'utf8')) as {
    slots: Array<{ id: string; preferredModel?: string; model: string; runsLaneWorkers: boolean }>;
  };
  const workers = roster.slots.filter((slot) => slot.runsLaneWorkers);
  assert.equal(workers.length, 1, 'one worker at a time is the owner-approved default');
  assert.equal(workers[0]?.id, 'nvidia-1');
  for (const slot of workers) {
    assert.equal(slot.preferredModel, 'opencode/hy4-flash-free');
    assert.match(slot.model, /^nvidia\d\/minimaxai\/minimax-m3\.1-flash$/);
  }
});