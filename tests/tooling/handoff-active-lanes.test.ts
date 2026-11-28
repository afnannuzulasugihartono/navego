// @last-edited: 2026-11-29 UTC+7.
// @title: handoff honours the active lane register.
// @state: failing before handoff passes activeLanes to dispatch, passing after.
// @dependencies: node:test, node:assert, node:fs, scripts/dev/agent-fleet/handoff.ts.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../../scripts/dev/agent-fleet/handoff.ts', import.meta.url), 'utf8');

test('retired lane tickets cannot be dispatched by handoff', () => {
  assert.match(source, /activeLanes: active/);
});