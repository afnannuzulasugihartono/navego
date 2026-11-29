// @last-edited: 2026-11-29 UTC+7.
// @title: the /harga decision point carries one verifiable proof line above the five buy buttons.
// @state: failing until the proof line is added to harga.tsx.
// @dependencies: node:test, node:assert, node:fs, site/app/routes/harga.tsx.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(new URL('../../site/app/routes/harga.tsx', import.meta.url), 'utf8');

// The three artifacts and the honest five-run record are already published on the homepage proof rail.
// /harga reuses them verbatim; nothing here is a new claim about a customer or a payment.
// The npm version comes from the site's one VERSION clock, not a second literal a release would forget to bump.

const PROOF_LINE = '<p className="note mt-2 center"><strong>Bukti yang bisa dicek:</strong> <a href="https://github.com/afnannuzulasugihartono/navego" rel="noreferrer">kode MIT</a>, <a href="https://www.npmjs.com/package/navego" rel="noreferrer">npm navego {VERSION}</a>, dan <a href="https://github.com/afnannuzulasugihartono/navego/blob/main/docs/proof/2026-11-27-engineer.md" rel="noreferrer">catatan lima kali jalan: 2 dari 5 PDF dua halaman terverifikasi</a>. Dua gagal kehabisan jatah sesi; dua cacat — ZIP diterima sebagai <code>.pdf</code> dan <code>settled: true</code> pada grid yang belum render — diperbaiki.</p>';

const liveLine = () => page.split('\n').find((line) => line.includes('Bukti yang bisa dicek:'))?.trim() ?? '';

test('the price page pins one proof line made of the homepage artifacts', () => {
  assert.equal(liveLine(), PROOF_LINE, 'the exact proof line with its three real hrefs must be present on /harga');
  assert.match(page, /import \{ SiteFooter, SiteHeader, VERSION \} from '\.\.\/components\/Chrome'/);
  assert.ok(PROOF_LINE.includes('npm navego {VERSION}'), 'the npm version must render from the one site clock');
});

test('the proof line sits above the first buy grid, not below the buttons', () => {
  const renderStart = page.indexOf('  return (');
  const lineAt = page.indexOf('Bukti yang bisa dicek:', renderStart);
  const firstGridAt = page.indexOf('<div className="plans plans--dense" role="list">', renderStart);
  assert.ok(lineAt > -1, 'a proof line must render on the page');
  assert.ok(firstGridAt > -1, 'the first buy grid must render on the page');
  assert.ok(lineAt < firstGridAt, 'the proof line must come before the five buy buttons');
});

test('the proof line invents no customer, rating, review, download count or settlement', () => {
  const line = liveLine();
  assert.doesNotMatch(line, /pelanggan|testimonial|ulasan|rating|review|ribuan|terjual|pembayaran berhasil|sudah dibayar/i);
  assert.match(line, /2 dari 5/);
  assert.match(line, /kehabisan jatah sesi/);
  assert.match(line, /ZIP diterima sebagai/);
  assert.match(line, /settled: true/);
});
