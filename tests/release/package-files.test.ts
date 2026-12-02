import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const local = path.join(repo, 'local');
const manifest = JSON.parse(fs.readFileSync(path.join(local, 'package.json'), 'utf8')) as { files?: string[] };
const published = new Set(manifest.files ?? []);

const importRe = /(?:^|\n)\s*(?:import|export)\s+(type\s+)?[^;]*?from\s*['"](\.[^'"]+)['"]/g;

test('every local module the CLI imports is in the published file list', () => {
  const sources = fs.readdirSync(local, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts'))
    .map((entry) => path.join(entry.parentPath, entry.name));
  const missing: string[] = [];
  for (const source of sources) {
    const text = fs.readFileSync(source, 'utf8');
    for (const match of text.matchAll(importRe)) {
      if (match[1]) continue;
      const request = match[2];
      if (!request) continue;
      if (!request.endsWith('.js')) continue;
      const target = path.resolve(path.dirname(source), request);
      const relative = path.relative(local, target).split(path.sep).join('/');
      if (relative.startsWith('..')) continue;
      if (published.has(relative)) continue;
      missing.push(`${path.relative(repo, source).split(path.sep).join('/')} imports ${relative}`);
    }
  }
  assert.deepEqual(missing, [], `these modules are imported but not published, so the installed package cannot load them:\n${missing.join('\n')}`);
});
