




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