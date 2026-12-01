




import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const shared = fileURLToPath(new URL('../../shared', import.meta.url));




const ANY_POSITION = /(:\s+any\b|<any>|as any\b|as any\[|\bany\[\]\()/g;

const offenders = (file: any, text: any) => {
  const code = text.split(/\r?\n/).map((line: any) => line.replace(/\/\/.*$/, '')).join('\n');
  const hits = [];
  for (const match of code.matchAll(ANY_POSITION)) {
    hits.push(`${file}:${(code.slice(0, match.index).match(/\n/g) || []).length + 1}`);
  }
  return hits;
};

test('no explicit any survives in the strict core', () => {
  const bad = [];
  for (const entry of fs.readdirSync(shared)) {
    if (!entry.endsWith('.ts') || entry.endsWith('.d.ts')) continue;
    const text = fs.readFileSync(path.join(shared, entry), 'utf8');
    bad.push(...offenders(entry, text));
  }
  assert.deepEqual(bad, [], `no explicit any in shared/:\n${bad.join('\n')}`);
});
