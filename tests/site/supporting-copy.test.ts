// @last-edited: 2026-11-30 UTC+7.
// @title: supporting pages speak with one voice.
// @state: failing before the repeated product sentence is replaced, passing after.
// @dependencies: node:test, node:assert, node:fs.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const routes = ['fitur.tsx', 'panduan-mcp-chrome-login.tsx', 'artikel-ai-browser-indonesia.tsx'];

test('pages that describe the product import the canonical line', () => {
  for (const file of routes) {
    const text = fs.readFileSync(`site/app/routes/${file}`, 'utf8');
    assert.match(text, /from '\.\.\/data\/copy'/, `${file} imports COPY`);
    assert.match(text, /COPY\.productLine/, `${file} renders the canonical line`);
    assert.match(text, /\{COPY\.productLine\}/, `${file} renders it as an expression, not literal text`);
  }
});

test('no route restates the old long product sentence', () => {
  for (const file of fs.readdirSync('site/app/routes').filter((name) => name.endsWith('.tsx'))) {
    const text = fs.readFileSync(`site/app/routes/${file}`, 'utf8');
    assert.ok(!text.includes('Navego adalah server MCP lokal'), `${file} has the old product sentence`);
  }
});
