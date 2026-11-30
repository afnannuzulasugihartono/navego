// @last-edited: 2026-11-29 UTC+7.
// @title: surface grader - the final artifact decides, not the worker's message.
// @state: failing before grade-website.ts exists, passing after the graders are implemented.
// @dependencies: node:test, node:assert, ../../scripts/dev/agent-fleet/task-contract.ts, ../../scripts/dev/agent-fleet/grade-website.ts.

import test from 'node:test';
import assert from 'node:assert/strict';
import { type TaskContract } from '../../scripts/dev/agent-fleet/task-contract.ts';
import { gradeSurface, gradeWebsite } from '../../scripts/dev/agent-fleet/grade-website.ts';

const contract: TaskContract = {
  id: '20261129-first-screen-price',
  surface: 'website',
  outcome: 'price, action and one proof visible without scroll',
  firstUse: ['Mulai $1', 'Lihat harga', 'Bukti yang bisa dicek'],
  grader: ['npm test -- tests/site/landing-price.test.ts'],
  reference: 'https://navego.pages.dev/',
  maxAttempts: 3,
};

test('a live page with the required first-use strings passes', async () => {
  const html = '<h1>Mulai $1</h1><a href="/harga">Lihat harga</a><p>Bukti yang bisa dicek</p>';
  assert.deepEqual(await gradeWebsite(html, contract), { passed: true, failures: [] });
});

test('only the main region counts as the first screen, with React markers ignored', async () => {
  const html = '<header>Promo halaman</header>' + 'x'.repeat(6000) + '<main><h1>Mulai $<!-- -->1<!-- --></h1><a href="/harga">Lihat<!-- --> harga</a><p><a>Repositori MIT</a></p></main><footer>Bukti yang bisa dicek</footer>';
  const result = await gradeWebsite(html, { ...contract, firstUse: ['Mulai $1', 'Lihat harga', 'Repositori MIT'] });
  assert.deepEqual(result, { passed: true, failures: [] });
  const footerOnly = await gradeWebsite(html, { ...contract, firstUse: ['Bukti yang bisa dicek'] });
  assert.equal(footerOnly.passed, false, 'a footer link is not a first-screen result');
});

test('a stale page reports the exact missing result', async () => {
  const result = await gradeWebsite('<h1>Harga</h1>', contract);
  assert.equal(result.passed, false);
  assert.ok(result.failures.includes('missing: Mulai $1'));
});

test('a wide fixed element fails the 375px check', async () => {
  const html = '<h1>Mulai $1</h1><a href="/harga">Lihat harga</a><p>Bukti yang bisa dicek</p><div style="width:900px"></div>';
  const result = await gradeWebsite(html, contract);
  assert.equal(result.passed, false);
  assert.ok(result.failures.some((failure) => failure.includes('375px')));
});

test('React comment markers between text and a number do not count as missing', async () => {
  const html = '<h1>Mulai $<!-- -->1<!-- --></h1><a href="/harga">Lihat<!-- --> harga</a><p>Bukti yang bisa dicek</p>';
  assert.deepEqual(await gradeWebsite(html, contract), { passed: true, failures: [] });
});

test('a required result below the first screen does not count', async () => {
  const html = '<main><h1>Mulai $1</h1>' + 'x'.repeat(1500) + '<p>Bukti yang bisa dicek</p></main>';
  const result = await gradeWebsite(html, { ...contract, firstUse: ['Bukti yang bisa dicek'] });
  assert.equal(result.passed, false);
  assert.ok(result.failures.includes('missing: Bukti yang bisa dicek'));
});

test('non-website surfaces grade through their own harness result', async () => {
  const mcp: TaskContract = { ...contract, surface: 'mcp-server', firstUse: ['navego_status'] };
  const good = await gradeSurface('{"passed":true,"failures":[]}', mcp);
  assert.deepEqual(good, { passed: true, failures: [] });
  const bad = await gradeSurface('{"passed":false,"failures":["wrong tool result"]}', mcp);
  assert.deepEqual(bad, { passed: false, failures: ['wrong tool result'] });
});
