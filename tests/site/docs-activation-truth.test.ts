




import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(new URL('../../site/app/routes/docs.tsx', import.meta.url), 'utf8');



const PAKET = 'Sekali beli. Aktif setelah pembayaran dikonfirmasi. $1–$9 per bulan, $17 Business (6 bulan), $33 Enterprise (1 tahun). Detail di <Link to="/harga">Harga</Link>.';

const paketLine = () =>
  page.split('\n').find((line) => line.includes('$1–$9 per bulan'))?.trim().replace(/^<p>|<\/p>$/g, '') ?? '';

test('no docs-page copy promises instant activation', () => {
  assert.ok(!page.includes('langsung aktif'), 'the scannable promise must not ship on the pre-purchase docs page');
});

test('the Paket dan pembayaran note states the confirmation rule and keeps the price list and Harga link', () => {
  assert.equal(paketLine(), PAKET);
});
