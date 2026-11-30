// @last-edited: 2026-11-30 UTC+7.
// @title: the landing first screen reads as a designed sequence, not a bullet list.
// @state: failing while the steps and proof use the tiny note style.
// @dependencies: node:test, node:assert, node:fs.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync('site/app/routes/index.tsx', 'utf8');
const css = fs.readFileSync('site/app/brand.css', 'utf8');

test('the four steps render as a numbered sequence', () => {
  assert.match(page, /<ol className="hero-steps">/);
  assert.match(page, /COPY\.steps\.map/);
  assert.ok(!page.includes('<ul className="note">'), 'the tiny bullet list is gone');
});

test('proof renders as chips, not underlined inline links', () => {
  assert.match(page, /<div className="proof-chips">/);
  assert.match(page, /className="chip"/);
});

test('the visual system defines the new first-screen classes', () => {
  for (const selector of ['.hero-steps', '.hero-steps li', '.proof-chips', '.price-line']) {
    assert.ok(css.includes(selector), `${selector} is styled`);
  }
});
