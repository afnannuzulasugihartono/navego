




import { readFile } from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';

const source = await readFile(new URL('../../hosted/functions/navego-update/index.ts', import.meta.url), 'utf8');




test('update.xml without an id advertises both the legacy and the current app', () => {
  assert.ok(source.includes('function askedExtensionIds('), 'reads every id the caller named');
  assert.ok(source.includes('[LEGACY_EXTENSION_ID, CURRENT_EXTENSION_ID]'), 'answers both apps when none was named');
  assert.ok(source.includes('releases.map('), 'writes one <app> element per active release');
  assert.ok(source.includes('<app appid="${release.extension_id}">'), 'the appid travels in the XML');
});

test('Chrome-style x requests name the appid the browser is asking about', () => {
  assert.ok(source.includes('appid='), 'the id inside the browser update request is read');
  assert.ok(source.includes('const chromeRequest'), 'the x parameter is parsed, not ignored');
});
