// @last-edited: 2026-11-29 UTC+7.
// @title: the first-screen price-details link emits the pricing ui.click decision step.
// @state: failing until the existing "Rincian ada di harga" link carries trackUiClick('pricing', '/').
// @dependencies: node:test, node:assert, node:fs, site/app/routes/index.tsx, site/app/lib/funnel.ts.

// A stranger who reads the visible starting price and follows "Rincian ada di harga" leaves the first decision step unobserved unless that exact link is tracked.
// The hero CTA is already measured; this pins the inline link beside it, without changing the price, its one source, the renewal wording or the proof links.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(new URL('../../site/app/routes/index.tsx', import.meta.url), 'utf8');
const funnel = fs.readFileSync(new URL('../../site/app/lib/funnel.ts', import.meta.url), 'utf8');
const costLine = (): string => page.split('\n').find((line) => line.includes('COPY.priceLine(STARTING_PRICE_USD)'))?.trim() ?? '';

test('the first-screen price-details link emits the existing pricing ui.click label', () => {
  assert.match(page, /import \{[^}]*\btrackUiClick\b[^}]*\} from '\.\.\/lib\/funnel'/, 'the tracker is already imported');
  assert.match(funnel, /'pricing'/, 'the pricing label is already declared, so no new label is needed');
  assert.match(
    costLine(),
    /<Link to="\/harga" onClick=\{\(\) => trackUiClick\('pricing', '\/'\)\}>harga<\/Link>/,
    'the price-details link must emit ui.click pricing on the landing path'
  );
});

test('the visible sentence and the structured offer still read one starting-price constant', () => {
  assert.match(page, /const STARTING_PRICE_USD = \d+;/, 'one starting-price constant is declared');
  assert.match(page, /"price":\s*STARTING_PRICE_USD/, 'the JSON-LD offer uses the constant');
  assert.match(page, /"priceCurrency":\s*"USD"/, 'the offer currency stays USD');
  assert.match(costLine(), /COPY\.priceLine\(STARTING_PRICE_USD\)/, 'the visible price uses the same constant');
  assert.doesNotMatch(page, /biaya model/, 'the model-cost detail is no longer repeated on the first screen');
  assert.doesNotMatch(page, /Mulai \$\d/, 'no second literal of the price appears in visible copy');
});

test('the hero tracking, renewal wording and three proof links survive unchanged', () => {
  assert.match(page, /<Link className="btn btn-solid" to="\/harga" onClick=\{\(\) => trackUiClick\('hero-primary', '\/'\)\}>Lihat harga<\/Link>/);
  assert.match(page, /<Link className="btn btn-ghost" to="\/unduh" onClick=\{\(\) => trackUiClick\('hero-secondary', '\/'\)\}>Semua cara memasang<\/Link>/);
  assert.match(fs.readFileSync(new URL('../../site/app/data/copy.ts', import.meta.url), 'utf8'), /berlaku satu bulan/, 'the no-auto-renewal wording stays in canonical copy');
  assert.match(page, /href=\{REPO_URL\}/, 'the repository proof link stays');
  assert.match(page, /npmjs\.com\/package\/navego/, 'the npm proof link stays');
  assert.match(page, /POPUP_SHOT/, 'the screenshot proof stays');
});

test('no invented customer, rating, review, download count, price or live version is written', () => {
  assert.doesNotMatch(page, /\btestimonial\b|\brating\b|\bulasan pelanggan\b|\bdiunduh \d+ orang\b|\b\d+ ribu pengguna\b/i);
  assert.doesNotMatch(page, /\$\d/, 'only the constant dollar amount appears, never a second literal price');
  assert.match(page, /SiteHeader, VERSION } from '\.\.\/components\/Chrome'/, 'the version comes from the Chrome component, not a literal');
  assert.doesNotMatch(costLine(), /\d+\.\d+\.\d+/, 'no live version string is invented in the price sentence');
});
