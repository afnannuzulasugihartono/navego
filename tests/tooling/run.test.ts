// @last-edited: 2026-11-30 UTC+7.
// @title: run - drive one task contract through validation, grading and the board.
// @state: failing before run.ts exists, passing after the one-shot runner is implemented.
// @dependencies: node:test, node:assert, ../../scripts/dev/agent-fleet/run.ts, ../../scripts/dev/agent-fleet/task-contract.ts.

import test from 'node:test';
import assert from 'node:assert/strict';
import { runContract } from '../../scripts/dev/agent-fleet/run.ts';
import type { TaskContract } from '../../scripts/dev/agent-fleet/task-contract.ts';

const contract: TaskContract = {
  id: '20261130-landing-first-screen',
  surface: 'website',
  outcome: 'price, first action and verifiable proof visible without scroll',
  firstUse: ['Mulai $1', 'Lihat harga', 'Bukti yang bisa dicek'],
  grader: ['npm test -- tests/site/landing-price.test.ts'],
  reference: 'https://navego.pages.dev/',
  maxAttempts: 3,
};

test('a shipped artifact closes the task and appears on the board', async () => {
  const result = await runContract(contract, '<h1>Mulai $1</h1><a href="/harga">Lihat harga</a><p>Bukti yang bisa dicek</p>');
  assert.equal(result.gate, 'done');
  assert.deepEqual(result.failures, []);
  assert.match(result.board, /20261130-landing-first-screen/);
  assert.match(result.board, /\| done \|/);
});

test('a stale artifact leaves the task building with the exact failed assertion', async () => {
  const result = await runContract(contract, '<h1>Harga</h1>');
  assert.equal(result.gate, 'building');
  assert.ok(result.failures.includes('missing: Mulai $1'));
  assert.match(result.board, /missing: Mulai \$1/);
});

test('an incomplete contract never starts', async () => {
  const result = await runContract({ ...contract, grader: [] }, '<h1>Mulai $1</h1>');
  assert.equal(result.gate, 'defining');
  assert.deepEqual(result.failures, ['task contract is incomplete']);
});
