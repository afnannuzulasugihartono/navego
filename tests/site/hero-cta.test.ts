// @last-edited: 2026-11-30 UTC+7.
// @title: hero-cta.test - the public first screen states its result once and backs it with real files.
// @state: one sentence, four compact steps, one price, one proof line, no repeated cards.
// @dependencies: node:test, strict, node:fs.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const source = fs.readFileSync(path.join(root, 'site', 'app', 'routes', 'index.tsx'), 'utf8');
const footer = fs.readFileSync(path.join(root, 'site', 'app', 'components', 'Chrome.tsx'), 'utf8');

const heroOf = (text: string): string => {
  const start = text.indexOf('<section className="page-hero');
  const end = text.indexOf('</section>', start);
  assert.ok(start >= 0 && end > start, 'the landing page must have a readable hero');
  return text.slice(start, end);
};

test('the lede is one sentence, with no action hidden inside it', () => {
  const hero = heroOf(source);
  const lede = hero.match(/<p className="lede">[\s\S]*?<\/p>/);
  assert.ok(lede, 'the hero explains the product in one place');
  assert.doesNotMatch(lede[0] ?? '', /<Link/, 'an inline link in the lede breaks across lines at 1440 px');
});

test('the first screen gives the steps once, then the price and proof', () => {
  const hero = heroOf(source);
  assert.match(hero, /COPY\.steps\.map/);
  assert.match(hero, /COPY\.priceLine\(STARTING_PRICE_USD\)/);
  assert.match(hero, /href=\{REPO_URL\}/);
  assert.match(hero, /npmjs\.com\/package\/navego/);
  assert.match(hero, /href=\{POPUP_SHOT\}/);
  assert.ok(!hero.includes('Langkah berikutnya'), 'no second copy of the steps');
  assert.ok(!hero.includes('trust-rail-item'), 'no explanatory cards restating the lede');
});

test('a real artifact and the extension screenshot are on the page', () => {
  assert.match(source, /popupProof from '.*docs\/store\/screenshots\/popup-pair-1280x800\.png'/);
  const hero = heroOf(source);
  assert.match(hero, /className="proof-sheet"/);
  assert.match(hero, /src="\/proof\/navego-drive-pdf-page1\.jpg"/);
  assert.match(hero, /href=\{POPUP_SHOT\}/);
  assert.match(source, /<img className="proof-shot" src=\{popupProof\}/);
});

test('the public hero stays an artifact: no account card, only a dashboard way back', () => {
  const hero = heroOf(source);
  assert.doesNotMatch(hero, /Masuk atau daftar/);
  assert.doesNotMatch(source, /magicEmail/);
  assert.match(hero, /to="\/dashboard">Buka dashboard<\/Link>/);
  assert.ok(source.indexOf('id="bukti-title"') > source.indexOf('</section>'), 'the proof section follows the hero');
});

test('the published document says what was blurred', () => {
  const hero = heroOf(source);
  assert.match(hero, /nama, NIM, dan tanda tangan diburam/);
  assert.match(hero, /alt="[^"]*diburam[^"]*"/);
  assert.doesNotMatch(hero, /apa adanya/, 'the published image is redacted, so "as-is" overstates it');
});

test('real files, facts and limits back the claim', () => {
  assert.match(source, /portalProof from '.*docs\/proof\/extension-portal\.jpg'/);
  assert.match(source, /\/contoh\/laporan-keuangan-2026-09\.xlsx/);
  assert.match(source, /\/contoh\/rencana-pemasaran-2027\.docx/);
  assert.match(source, /\/contoh\/rencana-strategis-2027\.pptx/);
  assert.match(source, /npm navego \{VERSION\}/);
  assert.match(source, /Batas jujur: belum Firefox atau Safari/);
  assert.match(footer, /MIT, npm navego, repo publik/);
});

test('the install command and price action survive without the old caveats', () => {
  const hero = heroOf(source);
  assert.match(hero, /WINDOWS_INSTALL_COMMAND/);
  assert.match(hero, /Salin perintah/);
  assert.match(hero, /to="\/harga"[\s\S]{0,160}?Lihat harga<\/Link>/);
  assert.match(hero, /macOS dan Linux: <Link to="\/unduh">unduh \.zip<\/Link>/);
  assert.ok(!hero.includes('tidak bisa dicabut'), 'policy detail moved to the install page');
});
