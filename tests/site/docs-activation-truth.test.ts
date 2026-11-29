// @last-edited: 2026-11-29 UTC+7.
// @title: the pre-purchase /docs page states the confirmation rule a buyer can actually expect.
// @state: failing while the "Paket dan pembayaran" note promises instant activation.
// @dependencies: node:test, node:assert, node:fs, site/app/routes/docs.tsx.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(new URL('../../site/app/routes/docs.tsx', import.meta.url), 'utf8');

// The docs summary keeps its price list and /harga link; only the activation claim changes.

const PAKET = 'Sekali beli. Aktif setelah pembayaran dikonfirmasi. $1–$9 per bulan, $17 Business (6 bulan), $33 Enterprise (1 tahun). Detail di <Link to="/harga">Harga</Link>.';

const paketLine = () =>
  page.split('\n').find((line) => line.includes('$1–$9 per bulan'))?.trim().replace(/^<p>|<\/p>$/g, '') ?? '';

test('no docs-page copy promises instant activation', () => {
  assert.ok(!page.includes('langsung aktif'), 'the scannable promise must not ship on the pre-purchase docs page');
});

test('the Paket dan pembayaran note states the confirmation rule and keeps the price list and Harga link', () => {
  assert.equal(paketLine(), PAKET);
});
