// @last-edited: 2026-11-28 UTC+7.
// @title: behaviour signals are wired into the live pages, not left as unused helpers.
// @state: failing before root and homepage import them, passing after.
// @dependencies: node:test, node:assert, node:fs.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = fs.readFileSync(new URL('../../site/app/root.tsx', import.meta.url), 'utf8');
const home = fs.readFileSync(new URL('../../site/app/routes/index.tsx', import.meta.url), 'utf8');

test('every route records scroll depth and dwell time', () => {
  assert.match(root, /trackScroll/);
  assert.match(root, /trackDwell/);
  assert.match(root, /addEventListener\('scroll'/);
});

test('the homepage labels its primary buttons for click tracking', () => {
  assert.match(home, /trackUiClick\('hero-primary'/);
  assert.match(home, /trackUiClick\('hero-secondary'/);
});