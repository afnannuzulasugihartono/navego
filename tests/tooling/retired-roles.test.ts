// @last-edited: 2026-11-29 UTC+7.
// @title: retired roles - no agent role files, role gates or peer-lane config remain.
// @state: failing before the role system is removed, passing after the cleanup.
// @dependencies: node:test, node:assert, node:fs.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('agent role bookkeeping is gone', () => {
  assert.equal(fs.existsSync('docs/agent-roles'), false, 'the role folder is removed');
  assert.equal(fs.existsSync('docs/agent-roles.md'), false, 'the role summary is removed');
  assert.equal(fs.existsSync('.opencode/agents'), false, 'generated agent files are removed');
  assert.equal(fs.existsSync('scripts/verify/role-scope.ts'), false, 'the role scope gate is removed');
  assert.doesNotMatch(fs.readFileSync('package.json', 'utf8'), /roles:check/);
  assert.match(fs.readFileSync('docs/automations.md', 'utf8'), /retired/);
});
