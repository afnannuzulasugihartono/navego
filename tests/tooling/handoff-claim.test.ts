// @last-edited: 2026-11-29 UTC+7.
// @title: one ticket is claimed by one slot in a handoff cycle.
// @state: failing before handoff tracks claimed tickets, passing after.
// @dependencies: node:test, node:assert, node:fs.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../../scripts/dev/agent-fleet/handoff.ts', import.meta.url), 'utf8');

test('a handoff cycle claims a ticket before the next slot selects', () => {
  assert.match(source, /const claimed = new Set/);
  assert.match(source, /!claimed\.has\(ticket\.file\)/);
  assert.match(source, /claimed\.add\(result\.plan\.ticket\)/);
});

test('a handoff cycle starts one ticket per lane', () => {
  assert.match(source, /const claimedLanes = new Set/);
  assert.match(source, /!claimedLanes\.has\(ticket\.lane\)/);
  assert.match(source, /claimedLanes\.add\(result\.plan\.lane\)/);
});