// @last-edited: 2026-11-28 UTC+7.
// @title: a trust rail above the install command, with only verifiable claims.
// @state: failing before the homepage carries the rail, passing after it.
// @dependencies: node:test, node:assert, node:fs.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(new URL('../../site/app/routes/index.tsx', import.meta.url), 'utf8');
const css = fs.existsSync(new URL('../../site/app/components/trust-rail.css', import.meta.url))
  ? fs.readFileSync(new URL('../../site/app/components/trust-rail.css', import.meta.url), 'utf8')
  : '';

test('the homepage shows four verifiable trust signals before asking for an install', () => {
  assert.match(page, /trust-rail/);
  assert.match(page, /Sesi Anda tetap di perangkat Anda/);
  assert.match(page, /Kode dan bukti terbuka/);
  assert.match(page, /Biaya jujur, tanpa perpanjangan/);
  assert.match(page, /Ada jalur bantuan/);
});

test('the rail is styled and never invents a customer or a review', () => {
  assert.match(css, /trust-rail/);
  assert.match(css, /@media/);
  assert.doesNotMatch(page, /testimonial|review|pelanggan kami|ribuan pengguna/i);
});
