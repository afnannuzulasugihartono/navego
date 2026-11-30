// @last-edited: 2026-11-30 UTC+7.
// @title: login first screen - one heading, three ways in, one return line.
// @state: failing before the pricing note is removed, passing after the rewrite.
// @dependencies: node:test, node:assert, node:fs.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync('site/app/routes/masuk.tsx', 'utf8');

test('the login page has one heading and three sign-in paths', () => {
  assert.equal((page.match(/<h1[\s>]/g) ?? []).length, 1);
  assert.ok(page.includes('id="googleButton"'));
  assert.ok(page.includes('id="githubButton"'));
  assert.ok(page.includes('Kirim tautan masuk'));
});

test('the login first screen carries no pricing or product paragraph', () => {
  assert.ok(!page.includes('Belum punya plan?'), 'pricing note is gone from login');
  assert.ok(!page.includes('Lihat harga'), 'no pricing CTA on login');
  assert.ok(!page.includes('Navego adalah'), 'no product restatement on login');
  assert.match(page, /backIsHarga/, 'the return-to intent stays');
  assert.match(page, /getReturnTo\(\)/, 'the redirect stays');
});
