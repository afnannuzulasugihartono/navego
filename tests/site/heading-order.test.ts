import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const client = path.join(root, 'site', 'build', 'client');

const pages = ['index.html', 'en.html', 'ar.html', 'de.html', 'pt.html', 'harga.html', 'docs.html', 'mcp.html', 'faq.html'];

const readBuilt = (file: string): string => {
  const target = path.join(client, file);
  assert.ok(fs.existsSync(target), `${file} is built before this test reads it`);
  return fs.readFileSync(target, 'utf8');
};

test('every page starts at h1 and never skips a level on the way down', () => {
  for (const page of pages) {
    const html = readBuilt(page);
    const levels = [...html.matchAll(/<h([1-6])[ >]/g)].map((m) => Number(m[1]));
    assert.equal(levels[0], 1, `${page} opens with an h1`);
    assert.equal(levels.filter((level) => level === 1).length, 1, `${page} carries exactly one h1`);
    let previous = 0;
    for (const level of levels) {
      assert.ok(!previous || level <= previous + 1, `${page} jumps from h${previous} to h${level}`);
      previous = level;
    }
  }
});

test('every page exposes the main landmark exactly once', () => {
  for (const page of pages) {
    const html = readBuilt(page);
    assert.equal((html.match(/<main[\s>]/g) || []).length, 1, `${page} has one main landmark`);
  }
});
