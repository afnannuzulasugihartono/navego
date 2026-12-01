




import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';





const root = new URL('../../', import.meta.url);
const manifest = JSON.parse(fs.readFileSync(new URL('extension/manifest.json', root), 'utf8'));
const INJECTED = ['lib/statement-file.js', 'content/record-main.js'];

test('every file MV3 loads as a classic script parses as one', () => {
  const files = [...manifest.content_scripts.flatMap((entry: any) => entry.js), ...INJECTED];
  assert.ok(files.length >= 2, 'the manifest must name its content scripts');
  for (const rel of files) {
    const source = fs.readFileSync(new URL(`extension/${rel}`, root), 'utf8');
    assert.doesNotThrow(() => new vm.Script(source, { filename: rel }),
      `${rel} is named as a classic script by the manifest or the worker, and must parse as one`);
  }
});
