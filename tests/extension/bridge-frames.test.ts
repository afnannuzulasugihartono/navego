









import test from 'node:test';
import assert from 'node:assert/strict';

import {
  handshakeFrame, completionFrame, pongFrame, parseFrame, isRunnableCommand, normalizeCommand
} from '../../extension/lib/socket-protocol.js';

test('a hello frame carries the identity and the protocol version', () => {
  const parsed = parseFrame(handshakeFrame('tok', 'opera'));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.message.type, 'hello');
  assert.equal(parsed.message.deviceName, 'opera');
  assert.equal(parsed.message.token, 'tok');
  assert.equal(typeof parsed.message.protocolVersion, 'number');
});

test('a complete frame states success or failure, never both', () => {
  const goodParse = parseFrame(completionFrame('c1', true, { ok: true }));
  assert.ok(goodParse.ok);
  const good = goodParse.message;
  assert.equal(good.ok, true);
  assert.deepEqual(good.result, { ok: true });
  assert.equal(good.error, undefined);

  const badParse = parseFrame(completionFrame('c1', false, null, { code: 'X', message: 'y' }));
  assert.ok(badParse.ok);
  const bad = badParse.message;
  assert.equal(bad.ok, false);
  assert.equal((bad.error as Record<string, unknown>).code, 'X');
  assert.equal(bad.result, undefined);
});

test('a command frame is only runnable when it has an id and a method', () => {
  const runnable = { type: 'command', command: { id: 'c1', method: 'tabs.list' } };
  assert.equal(isRunnableCommand(runnable), true);
  const normalized = normalizeCommand(runnable);
  assert.ok(normalized);
  assert.deepEqual(normalized.method, 'tabs.list');
  assert.equal(isRunnableCommand({ type: 'command', command: { method: 'tabs.list' } }), false);
  assert.equal(isRunnableCommand({ type: 'command', command: { id: 'c1' } }), false);
  assert.equal(isRunnableCommand({ type: 'pong' }), false);
  assert.equal(isRunnableCommand(null), false);
});

test('the heartbeat answers a ping so an idle worker never dies', () => {
  assert.deepEqual(JSON.parse(pongFrame()), { type: 'pong' });
});

test('an oversized or malformed frame is refused instead of parsed', () => {
  assert.equal(parseFrame('not json').ok, false);
  assert.equal(parseFrame(JSON.stringify({ type: 'command' }), 4).ok, false);
});
