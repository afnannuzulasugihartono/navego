









import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const local = resolve(here, '..', '..', 'local').replace(/\\/g, '/');
const shipped = JSON.parse(readFileSync(join(local, 'package.json'), 'utf8')).files;

const IMPORT = /from '(\.{1,2}\/[^']+)'/g;





const outside: any = [];







const reachable = (entry: any) => {
  const seen = new Set();
  const walk = (name: any) => {
    if (seen.has(name)) return;
    seen.add(name);
    const file = join(local, `${name}.js`);
    const source = readFileSync(file, 'utf8');
    for (const [, specifier] of source.matchAll(IMPORT)) {
      assert.ok(specifier);
      const absolute = resolve(dirname(file), specifier).replace(/\\/g, '/');
      if (!absolute.startsWith(`${local}/`) && absolute !== local) {
        outside.push(`${name} imports ${specifier}`);
        continue;
      }
      const next = absolute.slice(local.length + 1).replace(/\.js$/, '');
      walk(next);
    }
  };
  walk(entry);
  return seen;
};








test('every relative import stays inside the package, so an installed copy can boot', () => {
  const bins = readdirSync(join(local, 'bin')).filter((name) => name.endsWith('.js'));
  const entries = bins.map((name) => `bin/${name.replace(/\.js$/, '')}`);
  for (const entry of entries) reachable(entry);
  reachable('mcp-server');
  assert.deepEqual(outside, [], `these imports die on an installed copy:\n${outside.join('\n')}`);
});

test('every module the bin can reach is inside the published files', () => {
  const bins = readdirSync(join(local, 'bin')).filter((name) => name.endsWith('.js'));
  const entries = bins.map((name) => `bin/${name.replace(/\.js$/, '')}`);
  const needed = [...entries.flatMap((entry) => [...reachable(entry)]), ...reachable('mcp-server')].map((name) => `${name}.js`);


  const missing = needed.filter((name) => !shipped.includes(name) && !(name.startsWith('bin/') && shipped.includes('bin')));
  assert.deepEqual(missing, [], `npx navego-local would install a package that dies on import: ${missing.join(', ')}`);
});





test('the list names nothing the package does not have', () => {
  const onDisk = new Set();
  for (const entry of readdirSync(local, { withFileTypes: true })) {
    if (entry.isFile() && /\.(js|cmd)$/i.test(entry.name)) onDisk.add(entry.name);
    if (!entry.isDirectory()) continue;
    for (const child of readdirSync(join(local, entry.name), { withFileTypes: true })) {
      if (child.isFile() && /\.(js|cmd)$/i.test(child.name)) onDisk.add(`${entry.name}/${child.name}`);
    }
  }

  const extra = shipped.filter((name: any) => name !== 'bin' && !onDisk.has(name));
  assert.deepEqual(extra, [], `the package lists files it does not have: ${extra.join(', ')}`);
});
