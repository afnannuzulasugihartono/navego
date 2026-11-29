// @last-edited: 2026-11-29 UTC+7.
// @title: a returned ticket releases its started marker so the lane is free again.
// @state: failing before watch releases markers on returned tickets, passing after.
// @dependencies: node:test, node:assert, node:fs.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../../scripts/dev/agent-fleet/watch.ts', import.meta.url), 'utf8');

test('returned tickets release their worker marker', () => {
  const block = source.slice(source.indexOf('if (!dryRun) {'), source.indexOf('const finalRows'));
  assert.match(block, /row\.state === 'returned'/);
  assert.match(block, /releaseMarker\(queueDir, marker, now\)/);
});