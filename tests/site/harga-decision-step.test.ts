// @last-edited: 2026-11-29 UTC+7.
// @title: the price page records the decision step between viewing a plan and paying.
// @state: failing until /harga records the declared ui.click step at its plan cards and proof links.
// @dependencies: node:test, node:assert, node:fs, site/app/routes/harga.tsx, site/app/lib/funnel.ts.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(new URL('../../site/app/routes/harga.tsx', import.meta.url), 'utf8');
const funnel = fs.readFileSync(new URL('../../site/app/lib/funnel.ts', import.meta.url), 'utf8');

const lines = page.split('\n');
const calls = [...page.matchAll(/trackUiClick\(\s*'([^']+)'/g)].map((match) => match[1] ?? '').sort();

const clickLabels = () => {
  const line = funnel.split('\n').find((candidate) => candidate.startsWith('const CLICK_LABELS'));
  return (line?.match(/'[^']+'/g) ?? []).map((quoted) => quoted.slice(1, -1)).sort();
};

const funnelSteps = () => {
  const block = funnel.match(/export type FunnelStep =([\s\S]*?);/)?.[1] ?? '';
  return [...block.matchAll(/'([^']+)'/g)].map((match) => match[1]).sort();
};

test('the price page calls the declared ui.click tracker at both decision points', () => {
  assert.match(page, /import \{[^}]*\btrackUiClick\b[^}]*\} from '\.\.\/lib\/funnel'/, 'harga.tsx must import the tracker from the funnel module');
  assert.deepEqual(calls, ['pricing', 'trust-link'], 'the two existing decision-point controls must each record one step');

  const card = lines.find((line) => line.includes('<section className="card plan"'));
  assert.ok(card?.includes("trackUiClick('pricing')"), 'pricing is recorded where a buyer chooses a plan');

  const proofAt = lines.findIndex((line) => line.includes('Bukti yang bisa dicek:'));
  assert.ok(lines[proofAt - 1]?.includes("trackUiClick('trust-link')"), 'trust-link wraps the proof-link group');
});

test('the wiring adds no click label and no funnel step', () => {
  assert.deepEqual(clickLabels(), ['footer', 'header', 'hero-primary', 'hero-secondary', 'pricing', 'trust-link']);
  assert.deepEqual(funnelSteps(), [
    'buy.click', 'install.click', 'install.view', 'page.view', 'pair.fail', 'pair.ok',
    'pair.start', 'pair.view', 'plan.view', 'ui.click', 'ui.dwell', 'ui.scroll'
  ]);
  for (const label of calls) assert.ok(clickLabels().includes(label), `${label} is already allowed by CLICK_LABELS`);
});

test('the activation, quota and honest proof claims survive the wiring', () => {
  assert.ok(page.includes('Sekali beli. Aktif setelah pembayaran dikonfirmasi.'), 'the confirmation rule is still scannable');
  assert.ok(page.includes('Kuota hari ini habis hari ini. Tidak diakumulasikan.'), 'the quota rule is still stated');
  assert.ok(page.includes('Bukti yang bisa dicek:'), 'the honest proof line is still present');
  assert.ok(page.includes('2 dari 5 PDF dua halaman terverifikasi'), 'the proof line still states the real five-run result');
  assert.ok(page.includes('npm navego {VERSION}'), 'the npm version still comes from the one site clock');
});

test('the price page invents no customer, rating, review, download count or price', () => {
  assert.doesNotMatch(page, /pelanggan|testimonial|ulasan|rating|review|ribuan|terjual|pembayaran berhasil/i);
  const prices = [...new Set(page.match(/\$\d+/g) ?? [])].sort();
  assert.deepEqual(prices, ['$1', '$17', '$3', '$33', '$5', '$7', '$9'], 'only the published prices appear');
});
