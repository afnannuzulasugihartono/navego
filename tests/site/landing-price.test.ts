// @last-edited: 2026-11-29 UTC+7.
// @title: the landing first screen states the real starting price from one source.
// @state: failing until the landing cost line and the JSON-LD offer share one constant.
// @dependencies: node:test, node:assert, node:fs, site/app/routes/index.tsx.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(new URL('../../site/app/routes/index.tsx', import.meta.url), 'utf8');
const source = () => page.match(/const STARTING_PRICE_USD = (\d+);/)?.[1] ?? '';
const costLine = () => page.split('\n').find((line) => line.includes('COPY.priceLine(STARTING_PRICE_USD)'))?.trim() ?? '';

test('the visible first-screen price and the structured offer read one constant', () => {
  assert.ok(source(), 'one starting-price constant is declared on the landing page');
  assert.match(page, /"price":\s*STARTING_PRICE_USD/, 'the JSON-LD offer uses the constant, not a second literal');
  assert.match(costLine(), /COPY\.priceLine\(STARTING_PRICE_USD\)/, 'the visible cost line uses the same clock');
  assert.ok(!/Mulai \$\d/.test(page), 'no literal price is duplicated in visible copy');
});

test('the cost line keeps the honest route, renewal rule and existing proof links', () => {
  assert.match(fs.readFileSync(new URL('../../site/app/data/copy.ts', import.meta.url), 'utf8'), /berlaku satu bulan/, 'the one-month rule stays in the canonical copy');
  assert.match(costLine(), /<Link to="\/harga"[\s\S]*?>harga<\/Link>/, 'the price-details link stays');
  assert.match(fs.readFileSync(new URL('../../site/app/data/copy.ts', import.meta.url), 'utf8'), /berlaku satu bulan/, 'the one-month rule stays in canonical copy');
  assert.match(page, /href={REPO_URL}/, 'the repository proof link stays');
  assert.match(page, /npmjs\.com\/package\/navego/, 'the npm proof link stays');
  assert.match(page, /POPUP_SHOT/, 'the screenshot proof stays');
  assert.doesNotMatch(page, /\btestimonial\b|\brating\b|\b\d+ ribu pengguna\b|\bdiunduh \d+ orang\b/i, 'no invented social proof appears');
});
