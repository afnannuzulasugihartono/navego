




import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync('site/app/routes/index.tsx', 'utf8');

test('proof appears once as three outbound links', () => {
  assert.ok(!page.includes('trust-rail-item'), 'no trust cards');
  assert.ok(!page.includes('Sesi Anda tetap di perangkat Anda'), 'no repeated privacy paragraph');
  assert.match(page, /className="chip" href=\{REPO_URL\}/);
  assert.match(page, /className="chip" href="https:\/\/www\.npmjs\.com\/package\/navego"/);
});

test('the compact proof line invents no customer or review', () => {
  assert.doesNotMatch(page, /testimonial|review|pelanggan kami|ribuan pengguna/i);
  assert.match(page, /href=\{REPO_URL\}/);
  assert.match(page, /href=\{POPUP_SHOT\}/);
});
