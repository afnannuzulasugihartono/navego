












import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../../', import.meta.url);
const migration = fs.readFileSync(new URL('hosted/migrations/20261122140000_opera_dashboard_action_two_phase.sql', root), 'utf8');
const api = fs.readFileSync(new URL('site/app/lib/dashboardApi.ts', root), 'utf8');
const dashboard = fs.readFileSync(new URL('site/app/routes/dashboard.tsx', root), 'utf8');

test('the server offers the enqueue and the wait as two separate functions', () => {
  assert.match(migration, /create or replace function public\.opera_start_on_my_device\(/);
  assert.match(migration, /create or replace function public\.opera_await_my_command\(/);
});

test('the one-transaction function is gone rather than left beside the pair', () => {
  assert.match(migration, /drop function if exists public\.opera_run_on_my_device\(text, jsonb, integer, text\)/);
});

test('the client asks for the command first and waits in a second call', () => {
  assert.match(api, /rpc<[^>]*>\('opera_start_on_my_device', \{ p_method: method \}\)/);
  assert.match(api, /rpc<[^>]*>\('opera_await_my_command', \{ p_command_id: commandId, p_timeout_ms: timeoutMs \}\)/);
  assert.doesNotMatch(api, /opera_run_on_my_device/);
});

test('the dashboard waits for the answer of the command it just started', () => {
  assert.match(dashboard, /await startOnDevice\(method\)/);
  assert.match(dashboard, /await awaitMyCommand\(commandId\)/);
  assert.doesNotMatch(dashboard, /runOnDevice/);
});

test('the wait only reads a command that belongs to the caller', () => {
  assert.match(migration, /d\.user_id = auth\.uid\(\)/);
});

test('the wait outlives the API statement timeout the caller would otherwise hit', () => {
  assert.match(migration, /set statement_timeout = '60s'/);
});

test('the answer is a panel, not a one-line status', () => {
  assert.match(dashboard, /runResult/);
  assert.match(dashboard, /run-result__facts/);
  for (const field of ['Primitive', 'Status', 'Durasi', 'Device']) {
    assert.ok(dashboard.includes(`<dt>${field}</dt>`), `the result panel names ${field}`);
  }
  assert.match(dashboard, /totalMs/);
});
