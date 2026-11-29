// @last-edited: 2026-11-30 UTC+7.
// @title: one canonical copy source - no route restates the product sentence.
// @state: failing before copy.ts exists, passing after the canonical strings are defined.
// @dependencies: node:test, node:assert, node:fs, ../../site/app/data/copy.ts.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { COPY } from '../../site/app/data/copy.ts';

const routes = fs.readdirSync('site/app/routes').filter((file) => file.endsWith('.tsx'));

test('the canonical copy is complete and keeps one price clock', () => {
  assert.ok(COPY.productLine.length > 10);
  assert.ok(COPY.proofLine.length > 10);
  assert.equal(COPY.firstAction, 'Lihat harga');
  assert.equal(COPY.steps.length, 4);
  assert.equal(COPY.priceLine(1), 'Mulai $1 sekali bayar, berlaku satu bulan.');
});

test('no route restates the product or proof sentence as a literal', () => {
  for (const file of routes) {
    const text = fs.readFileSync(`site/app/routes/${file}`, 'utf8');
    assert.ok(!text.includes(COPY.productLine), `${file} restates the product sentence`);
    assert.ok(!text.includes(COPY.proofLine), `${file} restates the proof sentence`);
  }
});
