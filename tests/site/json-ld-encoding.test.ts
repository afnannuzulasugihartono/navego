import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { jsonLd } from '../../site/app/lib/json-ld.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('a hostile string cannot close the script element it sits in', () => {
  const hostile = '</script><img src=x onerror=alert(1)>';
  const encoded = jsonLd({ name: hostile });
  assert.equal(encoded.includes('</script>'), false, 'the raw closing tag is escaped');
  assert.equal(encoded.includes('<'), false, 'no raw angle bracket survives');
});

test('line separators that break JavaScript strings are escaped', () => {
  const encoded = jsonLd({ note: 'a\u2028b\u2029c' });
  assert.equal(encoded.includes('\u2028'), false);
  assert.equal(encoded.includes('\u2029'), false);
});

test('the encoded payload still parses back to the same object', () => {
  const value = { name: '</script>', list: [1, 2, 3], nested: { ok: true } };
  assert.deepEqual(JSON.parse(jsonLd(value)), value);
});

test('every JSON-LD block in the built site goes through the encoder', () => {
  const routes = path.join(root, 'site/app/routes');
  for (const name of fs.readdirSync(routes)) {
    if (!name.endsWith('.tsx')) continue;
    const text = fs.readFileSync(path.join(routes, name), 'utf8');
    if (!text.includes('application/ld+json')) continue;
    assert.match(text, /jsonLd\(/, `${name} encodes its structured data instead of stringifying it raw`);
    assert.doesNotMatch(text, /dangerouslySetInnerHTML=\{\{ __html: JSON\.stringify\(/, `${name} does not stringify into the DOM directly`);
  }
});
