// @last-edited: 2026-11-30 UTC+7.
// @title: landing first screen - one sentence, one price, one action, three proofs.
// @state: failing before the hero uses canonical copy, passing after the rewrite.
// @dependencies: node:test, node:assert, node:fs, ../../site/app/data/copy.ts.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync('site/app/routes/index.tsx', 'utf8');

test('the hero imports and renders the canonical product and price lines', () => {
  assert.match(page, /from '\.\.\/data\/copy'/);
  assert.match(page, /COPY\.productLine/);
  assert.match(page, /COPY\.priceLine\(STARTING_PRICE_USD\)/);
  assert.ok(!page.includes('Navego adalah server MCP lokal'), 'the old long lede is gone');
});

test('the hero keeps one primary action and three proof links', () => {
  assert.equal((page.match(/Lihat harga<\/Link>/g) ?? []).length, 1, 'one primary CTA');
  for (const proof of ['REPO_URL', 'npmjs.com/package/navego', 'POPUP_SHOT']) {
    assert.ok(page.includes(proof), `${proof} survives`);
  }
  assert.match(page, /trackUiClick\('pricing', '\/'\)/);
});
