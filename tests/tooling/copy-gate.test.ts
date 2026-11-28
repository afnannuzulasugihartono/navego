// @last-edited: 2026-11-28 UTC+7.
// @title: copy gate - public text states value once and never begs.
// @state: failing before scripts/dev/agent-fleet/copy-gate.ts exists, passing after.
// @dependencies: node:test, node:assert, scripts/dev/agent-fleet/copy-gate.ts.

import test from 'node:test';
import assert from 'node:assert/strict';
import { checkCopy } from '../../scripts/dev/agent-fleet/copy-gate.ts';

const good = [
  'Navego drives an agent inside the Chrome session the person already has.',
  'Price: https://navego.pages.dev/harga, $1 for one month.',
  'Disclosure: I maintain Navego.'
].join('\n');

test('a direct message with value, price and disclosure passes', () => {
  assert.equal(checkCopy(good).verdict, 'pass');
});

test('begging language is refused', () => {
  const bad = `${good}\nIf it is not useful, no reply needed.`;
  const verdict = checkCopy(bad);
  assert.equal(verdict.verdict, 'refuse');
  assert.match(verdict.reasons.join(' '), /begging/i);
});

test('a message with no price or no disclosure is refused', () => {
  assert.equal(checkCopy(good.replace(/Price:[^\n]+\n/, '')).verdict, 'refuse');
  assert.equal(checkCopy(good.replace(/Disclosure:[^\n]+/, '')).verdict, 'refuse');
});
test('the stacked Steel message passes the same gate', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const url = await import('node:url');
  const root = url.fileURLToPath(new URL('../../', import.meta.url));
  const text = fs.readFileSync(path.join(root, 'docs/agent-roles/queue/operator-to-sales-rep-20261127-2315.md'), 'utf8');
  const quoted = text.match(/^> (Navego[\s\S]+)$/m)?.[1] ?? '';
  assert.ok(quoted, 'the ticket carries the exact message to send');
  assert.equal(checkCopy(quoted).verdict, 'pass', JSON.stringify(checkCopy(quoted).reasons));
});