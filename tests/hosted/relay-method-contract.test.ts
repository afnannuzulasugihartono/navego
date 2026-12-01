








import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../../', import.meta.url);
const protocol = fs.readFileSync(new URL('extension/lib/protocol.js', root), 'utf8');



const seedFiles = ['hosted/migrations/20261110230000_opera_methods_from_contract.sql', 'hosted/migrations/20261112000000_opera_methods_record_scan.sql', 'hosted/migrations/20261113000000_opera_methods_dump.sql'];
const migration = seedFiles.map((file) => fs.readFileSync(new URL(file, root), 'utf8')).join('\n');

const specMatch = protocol.match(/export const METHOD_SPECS = Object\.freeze\(\{([\s\S]*?)\n\}\);/);
if (!specMatch) throw new Error('the protocol names METHOD_SPECS');
const spec = specMatch[1];
if (!spec) throw new Error('the protocol carries the METHOD_SPECS body');
const methods = [...spec.matchAll(/'([a-z_]+\.[a-z_]+)':\s*\{\s*timeoutMs:\s*(\w+)\s*\}/g)]
  .map((match) => ({ method: match[1], timeout: match[2] }));

test('the contract names the methods it serves', () => {
  assert.ok(methods.length >= 30, `the contract holds its methods, found ${methods.length}`);
  assert.ok(methods.some((entry) => entry.method === 'statement.manifest'), 'including the one the relay was missing');
  assert.ok(methods.some((entry) => entry.method === 'statement.download'), 'and the other one');
});

test('the relay list is seeded from the contract, method for method', () => {
  for (const entry of methods) {
    assert.ok(
      migration.includes(`('${entry.method}',`),
      `the seed writes ${entry.method}, so the relay may run it`
    );
  }
});

test('the seed only touches the methods of the contract', () => {
  const seeded = [...migration.matchAll(/\('([a-z_]+\.[a-z_]+)',\s*\d+,\s*true\)/g)].map((match) => match[1]);
  assert.deepEqual(seeded.sort(), methods.map((entry) => entry.method).sort(),
    'the seeded list is the contract, not a hand-kept copy of it');
});
