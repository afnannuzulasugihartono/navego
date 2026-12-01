




import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const dir = path.join(root, 'local', 'lib');

const exportNames = (text: any) => [...text.matchAll(/^export (?:async function|function|const|class) (\w+)/gm)].map((match) => match[1]);

for (const spec of [
  { js: 'endpoints.js', def: 'endpoints.d.ts' },
  { js: 'socket-protocol.js', def: 'socket-protocol.d.ts' },
]) {
  test(`${spec.def} declares every export ${spec.js} has`, () => {
    const js = readFileSync(path.join(dir, spec.js), 'utf8');
    const def = readFileSync(path.join(dir, spec.def), 'utf8');
    for (const name of exportNames(js)) {
      assert.match(def, new RegExp(`\\b${name}\\b`), `${spec.def} does not declare ${name}`);
    }
    for (const name of exportNames(def)) {
      assert.ok(exportNames(js).includes(name), `${spec.def} declares ${name}, which ${spec.js} does not export`);
    }
  });
}
