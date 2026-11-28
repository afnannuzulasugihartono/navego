// @last-edited: 2026-11-29 UTC+7.
// @title: English conversion pages, not just an English landing page.
// @state: failing before /en/harga and /en/unduh exist, passing after.
// @dependencies: node:test, node:assert, node:fs.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (file: string): string => fs.readFileSync(new URL('../../' + file, import.meta.url), 'utf8');

test('English pricing and download routes are registered and prerendered', () => {
  const routes = read('site/app/routes.ts');
  const config = read('site/react-router.config.ts');
  const sitemap = read('site/public/sitemap.xml');
  for (const path of ['en/harga', 'en/unduh']) {
    assert.match(routes, new RegExp(`['"]${path}['"]`));
    assert.match(config, new RegExp(`'/${path}'`));
    assert.match(sitemap, new RegExp(`${path}</loc>`));
  }
});

test('the English landing page links to English conversion pages', () => {
  const en = read('site/app/routes/en.tsx');
  assert.match(en, /to="\/en\/harga"/);
  assert.match(en, /to="\/en\/unduh"/);
});