// @last-edited: 2026-11-28 UTC+7.
// @title: honest software structured data - name, price, category, OS; never a fabricated rating.
// @state: failing before the homepage and guide carry JSON-LD, passing after it.
// @dependencies: node:test, node:assert, node:fs.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const home = fs.readFileSync(new URL('../../site/app/routes/index.tsx', import.meta.url), 'utf8');
const guide = fs.readFileSync(new URL('../../site/app/routes/panduan-mcp-chrome-login.tsx', import.meta.url), 'utf8');

test('both public product pages carry SoftwareApplication JSON-LD', () => {
  for (const source of [home, guide]) {
    assert.match(source, /application\/ld\+json/);
    assert.match(source, /"@type": "SoftwareApplication"/);
    assert.match(source, /"price": (?:1|STARTING_PRICE_USD)/);
    assert.match(source, /"priceCurrency": "USD"/);
  }
});

test('the homepage price constant is the real starting price', () => {
  assert.match(home, /const STARTING_PRICE_USD = 1;/);
});

test('no rating or review is invented', () => {
  for (const source of [home, guide]) {
    assert.doesNotMatch(source, /aggregateRating|ratingValue|reviewCount/);
  }
});