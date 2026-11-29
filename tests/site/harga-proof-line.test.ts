// @last-edited: 2026-11-29 UTC+7.
// @title: the /harga decision point states verifiable proof in two short sentences a scanner can catch.
// @state: failing while the proof line above the buy grid still carries implementation jargon.
// @dependencies: node:test, node:assert, node:fs, site/app/routes/harga.tsx, docs/proof/2026-11-27-engineer.md.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(new URL('../../site/app/routes/harga.tsx', import.meta.url), 'utf8');
const fiveRunNote = fs.readFileSync(new URL('../../docs/proof/2026-11-27-engineer.md', import.meta.url), 'utf8');

const REPO = 'https://github.com/afnannuzulasugihartono/navego';
const NPM = 'https://www.npmjs.com/package/navego';
const NOTE = `${REPO}/blob/main/docs/proof/2026-11-27-engineer.md`;

// The three artifacts already published on the homepage proof rail are reused at the decision point.
// The npm version comes from the site's one VERSION clock, never a second literal a release would forget.
// The two named defects were cut from the primary line, not retired: they stay reachable behind the note link.

const proofLine = () => page.split('\n').find((line) => line.includes('Bukti yang bisa dicek:'))?.trim() ?? '';
const plainWords = () => proofLine().replace(/<[^>]*>/g, '').trim();
const sentences = () => plainWords().split(/(?<=\.)\s+/).filter(Boolean);

test('the proof line is two short sentences free of implementation jargon', () => {
  const line = proofLine();
  assert.ok(line, 'a proof line must render on /harga');
  assert.doesNotMatch(line, /\.pdf\b/i, 'the file-extension detail belongs in the linked note, not the primary line');
  assert.doesNotMatch(line, /settled:\s*true/i, 'the wait-status detail belongs in the linked note, not the primary line');
  assert.doesNotMatch(line, /ZIP diterima sebagai/i, 'the two named defects belong in the linked note, not the primary line');
  assert.equal(sentences().length, 2, 'a scanner gets two one-idea sentences, not one dense paragraph');
  assert.ok(sentences().every((sentence) => sentence.length <= 110), `each sentence must stay scannable: ${sentences().map((sentence) => sentence.length).join(',')}`);
});

test('the proof line keeps the three real outbound artifacts and the honest result', () => {
  const line = proofLine();
  assert.ok(line.includes(`href="${REPO}"`), 'the MIT repository link must survive');
  assert.ok(line.includes(`href="${NPM}"`), 'the npm package link must survive');
  assert.ok(line.includes(`href="${NOTE}"`), 'the five-run note link must survive');
  assert.match(line, /kode MIT/i, 'the licence claim must survive');
  assert.ok(line.includes('npm navego {VERSION}'), 'the version must render from the one site clock');
  assert.ok(!/\b\d+\.\d+\.\d+\b/.test(line), 'no version literal may be repeated in the line');
  assert.match(line, /2 dari 5 PDF dua halaman terverifikasi/, 'the honest five-run result must survive');
  assert.match(page, /import \{ SiteFooter, SiteHeader, VERSION \} from '\.\.\/components\/Chrome'/);
});

test('the proof line sits above the first buy grid and the confirmation rule stays on the page', () => {
  const renderStart = page.indexOf('  return (');
  const lineAt = page.indexOf('Bukti yang bisa dicek:', renderStart);
  const firstGridAt = page.indexOf('<div className="plans plans--dense" role="list">', renderStart);
  assert.ok(lineAt > -1, 'a proof line must render on the page');
  assert.ok(firstGridAt > -1, 'the first buy grid must render on the page');
  assert.ok(lineAt < firstGridAt, 'the proof line must come before the five buy buttons');
  assert.match(page, /Aktif setelah pembayaran dikonfirmasi/, 'the confirmation rule must remain intact');
});

test('the shortened line invents no customer, rating, download count or price', () => {
  const line = proofLine();
  assert.doesNotMatch(line, /pelanggan|testimonial|testimoni|ulasan|rating|review|ribuan|terjual|diunduh|download|pembayaran berhasil|sudah dibayar/i);
  assert.doesNotMatch(line, /\$\s?\d/, 'no price belongs in the proof line');
  assert.match(fiveRunNote, /settled: true/, 'the false-settled defect must stay in the linked note');
  assert.match(fiveRunNote, /ZIP/, 'the ZIP-as-PDF defect must stay in the linked note');
});
