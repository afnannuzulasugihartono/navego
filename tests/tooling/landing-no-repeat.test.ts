// @last-edited: 2026-11-30 UTC+7.
// @title: landing first screen states each idea once.
// @state: failing while the h1, lede, trust cards and install note repeat the same idea.
// @dependencies: node:test, node:assert, node:fs.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync('site/app/routes/index.tsx', 'utf8');

test('the hero does not repeat the product sentence in the heading and lede', () => {
  assert.match(page, /<h1[^>]*>Agent AI di Chrome Anda\.<\/h1>/);
  assert.ok(!page.includes('Agent Anda lanjut di Chrome'), 'the old h1 is gone');
  assert.doesNotMatch(page, /Navego adalah server MCP lokal/, 'the long lede is gone');
});

test('the first screen uses one compact step line instead of four explanatory cards', () => {
  assert.ok(!page.includes('trust-rail-item'), 'the four trust cards are gone');
  assert.ok(!page.includes('Langkah berikutnya'), 'the step paragraph is gone');
  assert.ok(!page.includes('biaya model ditagih penyedia AI Anda'), 'the repeated cost note is gone');
  assert.match(page, /COPY\.steps\.map/, 'the four steps render once as a compact list');
});
