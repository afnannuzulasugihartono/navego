// @last-edited: 2026-11-29 UTC+7.
// @title: task contract - every task names one surface, its first-use result and its grader.
// @state: failing before task-contract.ts exists, passing after the validator is implemented.
// @dependencies: node:test, node:assert, ../../scripts/dev/agent-fleet/task-contract.ts.

import test from 'node:test';
import assert from 'node:assert/strict';
import { validateContract, type TaskContract } from '../../scripts/dev/agent-fleet/task-contract.ts';

const good: TaskContract = {
  id: '20261129-first-screen-price',
  surface: 'website',
  outcome: 'price, action and one proof visible without scroll',
  firstUse: ['Mulai $1', 'Lihat harga', 'Bukti yang bisa dicek'],
  grader: ['npm test -- tests/site/landing-price.test.ts'],
  reference: 'https://navego.pages.dev/',
  maxAttempts: 3,
};

test('a complete contract validates cleanly', () => {
  assert.deepEqual(validateContract(good), { ok: true, reasons: [] });
});

test('a contract without a grader is refused', () => {
  assert.equal(validateContract({ ...good, grader: [] }).ok, false);
});

test('a contract without a first-use result is refused', () => {
  assert.equal(validateContract({ ...good, firstUse: [] }).ok, false);
});

test('a contract with more than three attempts is refused', () => {
  assert.equal(validateContract({ ...good, maxAttempts: 4 }).ok, false);
});

test('a contract without a reference artifact is refused', () => {
  assert.equal(validateContract({ ...good, reference: '' }).ok, false);
});

test('an unknown surface is refused', () => {
  assert.equal(validateContract({ ...good, surface: 'dashboard' as TaskContract['surface'] }).ok, false);
});
