// @last-edited: 2026-11-28 UTC+7.
// @title: fleet audit - every layer is judged by real output, not by activity.
// @state: failing before scripts/dev/agent-fleet/audit.ts exists, passing after it.
// @dependencies: node:test, node:assert, scripts/dev/agent-fleet/audit.ts.

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rankGaps, validateRegister, type AuditRegister } from '../../scripts/dev/agent-fleet/audit.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const register = JSON.parse(
  (await import('node:fs')).readFileSync(path.join(root, 'agents/shared/audits/register.json'), 'utf8')
) as AuditRegister;

test('the register covers product, architecture, agents, site trust and revenue', () => {
  const errors = validateRegister(register);
  assert.deepEqual(errors, []);
  assert.deepEqual(register.dimensions.map((d) => d.id).sort(),
    ['agents', 'architecture', 'feedback', 'product', 'revenue', 'site_trust']);
});

test('gaps are ranked by real output weight, revenue first', () => {
  const ranked = rankGaps(register);
  assert.equal(ranked[0]?.id, 'revenue');
  assert.equal(ranked[1]?.id, 'site_trust');
});

test('a dimension with no measurable output source is invalid', () => {
  const first = register.dimensions[0];
  assert.ok(first);
  const broken: AuditRegister = {
    ...register,
    dimensions: [{ ...first, source: '' }]
  };
  assert.match(validateRegister(broken).join(' '), /source/i);
});
