// @last-edited: 2026-11-29 UTC+7.
// @title: every scannable activation claim on /harga states the confirmation rule a buyer can actually expect.
// @state: failing while the notes, FAQ answer and meta description promise instant activation.
// @dependencies: node:test, node:assert, node:fs, site/app/routes/harga.tsx.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(new URL('../../site/app/routes/harga.tsx', import.meta.url), 'utf8');

const NOTE = 'Sekali beli. Aktif setelah pembayaran dikonfirmasi. Tidak ada perpanjangan otomatis.';
const RENCANA = 'Sekali beli. Aktif setelah pembayaran dikonfirmasi. Starter sampai Advanced berlaku 1 bulan; Business 6 bulan; Enterprise 1 tahun.';
const DESCRIPTION = 'Sekali beli. Aktif setelah pembayaran dikonfirmasi. PayPal. Tidak ada tagihan tersembunyi.';

test('no price-page copy or meta description promises instant activation', () => {
  assert.ok(!page.includes('langsung aktif'), 'the scannable promise must not ship beside the confirmation rule');
});

test('the activation rule is scannable once and the rencana answer and meta description repeat it', () => {
  assert.match(page, new RegExp(`<p className="lede">${NOTE.replace(/\./g, '\\.')}<\\/p>`), 'the hero states the confirmation rule');

  const notes = [...page.matchAll(/<p className="section-note">(.*?)<\/p>/g)].map((match) => match[1]);
  assert.ok(notes.every((note) => note === NOTE), 'any plan-grid note repeats the same true rule');

  const rencana = page.split('\n').find((line) => line.includes("['rencana',")) ?? '';
  const cells = rencana.match(/'[^']*'/g)?.map((cell) => cell.slice(1, -1)) ?? [];
  assert.deepEqual(cells, ['rencana', 'Plan, bukan langganan', RENCANA]);

  assert.equal(page.match(/description: '([^']*)'/)?.[1], DESCRIPTION);
});
