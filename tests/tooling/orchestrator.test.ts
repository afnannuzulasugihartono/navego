// @last-edited: 2026-11-29 UTC+7.
// @title: orchestrator - a task advances through gates and stops after three failures.
// @state: failing before orchestrator.ts exists, passing after advance is implemented.
// @dependencies: node:test, node:assert, ../../scripts/dev/agent-fleet/task-contract.ts, ../../scripts/dev/agent-fleet/orchestrator.ts.

import test from 'node:test';
import assert from 'node:assert/strict';
import { type TaskContract } from '../../scripts/dev/agent-fleet/task-contract.ts';
import { advance } from '../../scripts/dev/agent-fleet/orchestrator.ts';

const contract: TaskContract = {
  id: '20261129-first-screen-price',
  surface: 'website',
  outcome: 'price, action and one proof visible without scroll',
  firstUse: ['Mulai $1', 'Lihat harga', 'Bukti yang bisa dicek'],
  grader: ['npm test -- tests/site/landing-price.test.ts'],
  reference: 'https://navego.pages.dev/',
  maxAttempts: 3,
};

test('a fresh valid task is defining', () => {
  assert.deepEqual(advance(contract, { attempts: 0, lastFailure: null, graderPassed: false }), { gate: 'defining', reason: null });
});

test('a task without a grader never starts', () => {
  assert.equal(advance({ ...contract, grader: [] }, { attempts: 0, lastFailure: null, graderPassed: false }).gate, 'defining');
});

test('a failed check sends the task back to the worker', () => {
  assert.equal(advance(contract, { attempts: 0, lastFailure: 'overflow at 375px', graderPassed: false }).gate, 'building');
});

test('three failures block the task with the exact reason', () => {
  const result = advance(contract, { attempts: 3, lastFailure: 'overflow at 375px', graderPassed: false });
  assert.equal(result.gate, 'blocked');
  assert.equal(result.reason, 'overflow at 375px');
});

test('a passing grader closes the task', () => {
  assert.equal(advance(contract, { attempts: 2, lastFailure: null, graderPassed: true }).gate, 'done');
});

test('no failure and no pass means the task is still being verified', () => {
  assert.equal(advance(contract, { attempts: 2, lastFailure: null, graderPassed: false }).gate, 'verifying');
});
