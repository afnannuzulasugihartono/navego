




import test from 'node:test';
import assert from 'node:assert/strict';
import { COPY, LOCALES, localeFromPath } from '../../site/app/lib/languages.ts';

test('the default set covers Indonesian, English, Arabic and widely used languages', () => {
  assert.deepEqual(LOCALES, ['id', 'en', 'ar', 'es', 'fr', 'de', 'pt']);
  for (const code of LOCALES) {
    assert.ok(COPY[code]?.title?.length > 10);
    assert.match(COPY[code]?.price ?? '', /1/);
  }
});

test('Arabic is right to left and path lookup is deterministic', () => {
  assert.equal(COPY.ar.dir, 'rtl');
  assert.equal(COPY.en.dir, 'ltr');
  assert.equal(localeFromPath('/ar'), 'ar');
  assert.equal(localeFromPath('/harga'), 'id');
});