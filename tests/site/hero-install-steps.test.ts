// @last-edited: 2026-11-30 UTC+7.
// @title: the landing steps are one compact list from the canonical copy source.
// @state: failing while a second numbered paragraph repeats the steps under the command.
// @dependencies: node:test, node:assert, node:fs, ../../site/app/data/copy.ts.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { COPY } from '../../site/app/data/copy.ts';

const source = fs.readFileSync('site/app/routes/index.tsx', 'utf8');
const hero = source.slice(source.indexOf('<section className="page-hero"'), source.indexOf('</section>'));

test('the four steps come from one list, not a repeated paragraph', () => {
  assert.match(hero, /COPY\.steps\.map/);
  assert.ok(!hero.includes('Langkah berikutnya'), 'the old numbered paragraph is gone');
  assert.equal(COPY.steps.length, 4);
  assert.match(COPY.steps[0] ?? '', /perintah pemasangan/);
  assert.match(COPY.steps[1] ?? '', /Masuk/);
  assert.match(COPY.steps[2] ?? '', /dashboard/);
  assert.match(COPY.steps[3] ?? '', /berkas/);
});

test('the copyable command sits in the hero after the steps', () => {
  const steps = hero.indexOf('COPY.steps.map');
  const command = hero.indexOf('WINDOWS_INSTALL_COMMAND');
  assert.ok(steps >= 0 && command > steps, 'order: steps, then the command');
  assert.match(hero, /Salin perintah/);
});
