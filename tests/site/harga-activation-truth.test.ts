// @last-edited: 2026-11-29 UTC+7.
// @title: every scannable activation claim on /harga states the confirmation rule a buyer can actually expect.
// @state: failing while the notes, FAQ answer and meta description promise instant activation.
// @dependencies: node:test, node:assert, node:fs, site/app/routes/harga.tsx.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(new URL('../../site/app/routes/harga.tsx', import.meta.url), 'utf8');

const NOTE = 'Sekali beli. Aktif setelah pembayaran dikonfirmasi. Tidak ada perpanjangan otomatis.';
const RENCANA = 'Sekali beli. Aktif setelah pembayaran dikonfirmasi. Starter, Basic, Plus, Pro, dan Advanced berlaku satu bulan; Business enam bulan; Enterprise satu tahun. Tidak ada perpanjangan otomatis.';
const DESCRIPTION = 'Sekali beli. Aktif setelah pembayaran dikonfirmasi. PayPal. Tidak ada tagihan tersembunyi.';

test('no price-page copy or meta description promises instant activation', () => {
  assert.ok(!page.includes('langsung aktif'), 'the scannable promise must not ship beside the confirmation rule');
});

test('each note above a buy grid, the rencana answer and the meta description state the confirmation rule', () => {
  const notes = [...page.matchAll(/<p className="section-note">(.*?)<\/p>/g)].map((match) => match[1]);
  assert.deepEqual(notes, [NOTE, NOTE], 'both plan grids need the same true note above their buttons');

  const rencana = page.split('\n').find((line) => line.includes("['rencana',")) ?? '';
  const cells = rencana.match(/'[^']*'/g)?.map((cell) => cell.slice(1, -1)) ?? [];
  assert.deepEqual(cells, ['rencana', 'Plan, bukan langganan', RENCANA]);

  assert.equal(page.match(/description: '([^']*)'/)?.[1], DESCRIPTION);
});
