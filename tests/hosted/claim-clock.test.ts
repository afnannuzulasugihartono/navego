























import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (p: any) => fs.readFileSync(new URL(p, root), 'utf8');

const MIGRATION = 'hosted/migrations/20261011120000_navego_claim_clock_timestamps.sql';
const migration = read(MIGRATION);

const open = migration.indexOf('$$');
const close = migration.indexOf('$$', open + 2);
const body = migration.slice(open + 2, close).split('\n')
  .filter((l) => !l.trimStart().startsWith('--')).join('\n');

test('the long-poll claim reads a clock that moves, never the one frozen at BEGIN', () => {

  assert.doesNotMatch(body, /now\(\)/,
    'no executable now() survives in the claim function');

  const clocks = body.match(/clock_timestamp\(\)/g) || [];
  assert.ok(clocks.length >= 8,
    `every elapsed-time read uses clock_timestamp() (found ${clocks.length})`);

  assert.match(body, /claimed_at\s*=\s*clock_timestamp\(\)/,
    'the claim stamp is the moment of the claim, not the start of the transaction');
  assert.match(body, /expires_at\s*>\s*v_now/,
    'the candidate SELECT reads the expiry against the current clock, so an expired command is not handed out');
});

test('exactly one overload of the claim function can exist', () => {

  const wrong = /drop function if exists public\.opera_claim_next_wait\(text, text, integer, text, integer, jsonb\);/;
  assert.match(migration, wrong,
    'the overload that a wrong parameter order would create is dropped explicitly');

  const declared = migration.match(/create or replace function public\.opera_claim_next_wait\(/g) || [];
  assert.equal(declared.length, 1, 'the migration declares the function exactly once');

  const signatureMatch = /create or replace function public\.opera_claim_next_wait\(([^)]*)\)/.exec(migration);
  assert.ok(signatureMatch, 'the migration declares the function signature');
  const signature = signatureMatch[1];
  assert.ok(signature, 'the signature body is present');
  const types = signature.split(',').map((s) => s.trim().split(/\s+/)[1]);
  assert.deepEqual(types, ['text', 'text', 'text', 'integer', 'jsonb', 'integer'],
    'and its parameter types are the ones the database already holds');
});

test('the signature the migration writes is the signature the bridge calls', () => {

  const bridge = read('hosted/functions/navego-bridge/index.ts');
  assert.match(bridge, /rpc\("opera_claim_next_wait", \{/,
    'the bridge still calls the long-poll claim');

  const call = /rpc\("opera_claim_next_wait", \{([\s\S]*?)\}/.exec(bridge);
  assert.ok(call, 'the bridge calls the long-poll claim with a named-argument object');
  const namedArgs = call[1];
  assert.ok(namedArgs, 'the named-argument object is present');
  const named = [...namedArgs.matchAll(/^\s*(p_[a-z_]+):/gm)].map((m) => m[1]);
  assert.deepEqual(named,
    ['p_device_name', 'p_token_hash', 'p_extension_version', 'p_protocol_version', 'p_capabilities', 'p_wait_ms'],
    'and it sends exactly the parameters the function declares, in the declared order, so no overload is ambiguous');

  const declaredMatch = /create or replace function public\.opera_claim_next_wait\(([^)]*)\)/.exec(migration);
  assert.ok(declaredMatch, 'the migration declares the function signature');
  const declared = declaredMatch[1];
  assert.ok(declared, 'the signature body is present');
  const declaredNames = declared.split(',').map((s) => s.trim().split(/\s+/)[0]);
  assert.deepEqual(declaredNames, named,
    'the migration declares the same names in the same order the bridge sends them');
});

test('the claim stays callable by exactly the role that runs it', () => {

  assert.match(migration,
    /revoke all on function public\.opera_claim_next_wait\(text, text, text, integer, jsonb, integer\) from public, anon, authenticated;/,
    'the queue is not readable by an anonymous or signed-in browser');
  assert.match(migration,
    /grant execute on function public\.opera_claim_next_wait\(text, text, text, integer, jsonb, integer\) to service_role;/,
    'and the bridge role can still claim');
});
