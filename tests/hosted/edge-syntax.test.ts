




import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';





function parses(source: any) {
  const withoutImports = source.replace(/^\s*import[^;]*;?$/gm, '');
  const withoutExports = withoutImports.replace(/^\s*export\s+(?=(const|let|var|function|async|class))/gm, '');
  return new Function(withoutExports);
}

test('the parser this gate uses can catch a duplicate declaration', () => {
  assert.throws(() => parses('const A = 1;\nconst A = 2;\n'), SyntaxError);
});

test('every edge function entrypoint parses', async () => {
  const dir = new URL('../../hosted/functions/', import.meta.url);
  const names = (await readdir(dir, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => name !== '_shared')
    .sort();

  assert.ok(names.length > 0, 'the tree has edge functions');
  for (const name of names) {
    const source = stripTypeScriptTypes(await readFile(new URL(`${name}/index.ts`, dir), 'utf8'));
    assert.doesNotThrow(() => parses(source), `${name}/index.ts does not parse`);
  }
});
