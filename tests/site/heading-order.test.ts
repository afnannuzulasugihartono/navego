import test from 'node:test';
import assert from 'node:assert/strict';
import { readBuilt } from '../helpers/built-site.ts';

const pages = ['index.html', 'en.html', 'ar.html', 'de.html', 'pt.html', 'harga.html', 'docs.html', 'mcp.html', 'faq.html'];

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
