// @last-edited: 2026-11-29 UTC+7.
// @title: the failed-job FAQ tells the truth about quota and points to the real dispute channel.
// @state: failing while the gagal summary promises no harm; passing once it states the daily-quota rule.
// @dependencies: node:test, node:assert, node:fs, site/app/routes/harga.tsx.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(new URL('../../site/app/routes/harga.tsx', import.meta.url), 'utf8');
const gagal = page.split('\n').find((line) => line.includes("['gagal',")) ?? '';
const cells = gagal.match(/'[^']*'/g)?.map((cell) => cell.slice(1, -1)) ?? [];

const SUMMARY = 'Pekerjaan gagal, kuota tidak dikembalikan';
const BODY = 'Kuota yang sudah terpakai tetap terpakai walau pekerjaannya gagal — kuota dihitung per hari. Kalau Anda yakin ada kesalahan, sampaikan lewat form dukungan di halaman Dukungan.';

test('the failed-job FAQ states the real daily-quota rule and names the dispute channel', () => {
  assert.deepEqual(cells, ['gagal', SUMMARY, BODY]);
});

test('the false no-harm promise is gone from the pricing page', () => {
  assert.ok(!page.includes('Pekerjaan gagal, Anda tidak dirugikan'), 'the old no-harm summary must not ship');
});
