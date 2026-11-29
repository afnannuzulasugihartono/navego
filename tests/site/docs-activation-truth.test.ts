// @last-edited: 2026-11-29 UTC+7.
// @title: the scannable activation claim on /docs states the confirmation rule a buyer can actually expect.
// @state: failing while the docs page promises "langsung aktif" under "Paket dan pembayaran".
// @dependencies: node:test, node:assert, node:fs, site/app/routes/docs.tsx.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(new URL('../../site/app/routes/docs.tsx', import.meta.url), 'utf8');

// The price list, plan periods and /harga link stay intact; only the claim changes.

const CLAIM = 'Sekali beli. Aktif setelah pembayaran dikonfirmasi. $1–$9 per bulan, $17 Business (6 bulan), $33 Enterprise (1 tahun). Detail di <Link to="/harga">Harga</Link>.';

const paket = page.match(/<h2 id="paket">Paket dan pembayaran<\/h2>\s*<p>(.*?)<\/p>/s)?.[1]?.trim() ?? '';

test('no docs copy promises instant activation', () => {
  assert.ok(!page.includes('langsung aktif'), 'the scannable promise must not ship on the pre-purchase docs page');
});

test('the Paket dan pembayaran claim states the confirmation rule verbatim', () => {
  assert.equal(paket, CLAIM, 'docs must state the rule in the same words as the money page, keeping prices and the /harga link');
});
