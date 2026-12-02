import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const catalog = JSON.parse(fs.readFileSync(path.join(root, 'site/app/data/tools.json'), 'utf8')) as Array<{
  group: string;
  items: Array<[string, string]>;
}>;

const listed = new Set(catalog.flatMap((group) => group.items.map(([name]) => name)));

const shipped = (): string[] => {
  const source = fs.readFileSync(path.join(root, 'local/tools.ts'), 'utf8');
  return [...source.matchAll(/^\s*name:\s*'([a-z_]+)'/gm)].map((match) => match[1] as string);
};

test('every tool the driver ships is documented on the site', () => {
  const tools = shipped();
  assert.ok(tools.length > 0, 'the driver declares its tools');
  const missing = tools.filter((name) => !listed.has(name));
  assert.deepEqual(missing, [], `the site catalog is missing ${missing.length} shipped tool(s): ${missing.join(', ')}`);
});

test('the site documents no tool the driver does not ship', () => {
  const tools = new Set(shipped());
  const extra = [...listed].filter((name) => !tools.has(name));
  assert.deepEqual(extra, [], `the site names ${extra.length} tool(s) the driver does not ship: ${extra.join(', ')}`);
});

test('the advertised count is derived from the catalog, never typed', () => {
  const pages = [
    'site/app/routes/index.tsx',
    'site/app/routes/fitur.tsx',
    'site/app/routes/harga.tsx',
    'site/app/routes/docs.tsx',
    'site/app/routes/mcp.tsx',
    'site/app/routes/en.tsx',
    'site/app/routes/en-harga.tsx',
    'site/app/routes/bandingkan.tsx',
    'site/app/components/Chrome.tsx'
  ];
  const total = catalog.reduce((sum, group) => sum + group.items.length, 0);
  assert.equal(total, shipped().length, `the catalog carries ${total} tools while the driver ships ${shipped().length}`);
  const typed = /\b(\d{2,3})\s+(?:tool MCP|MCP tools)\b/g;
  for (const page of pages) {
    const text = fs.readFileSync(path.join(root, page), 'utf8');
    for (const match of text.matchAll(typed)) {
      assert.equal(match[1], String(total), `${page} types ${match[1]} where the catalog carries ${total}`);
    }
  }
});
