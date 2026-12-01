













import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEVICE_PROTOCOL_VERSION,
  FRAME_MAX_BYTES,
  completionFrame,
  encodeCompletionFrame,
  handshakeFrame,
  isFatalClose,
  isReady,
  isRunnableCommand,
  normalizeCommand,
  parseFrame
} from '../../extension/lib/socket-protocol.js';
import { RESULT_BUDGET_BYTES, RESULT_ENVELOPE_BYTES } from '../../extension/lib/serialize.js';

test('the handshake carries the token and the device name the bridge verifies', () => {
  const frame = JSON.parse(handshakeFrame('secret-token', 'opera'));
  assert.equal(frame.type, 'hello');
  assert.equal(frame.token, 'secret-token');
  assert.equal(frame.deviceName, 'opera');
  assert.equal(frame.protocolVersion, DEVICE_PROTOCOL_VERSION);
});

test('a completion reports success without an error key, or a reader cannot tell which won', () => {
  const frame = JSON.parse(completionFrame('c-1', true, { ok: true }));
  assert.equal(frame.ok, true);
  assert.equal(frame.error, undefined);
});

test('a failed completion always carries an error, so a failure is never a silent success', () => {
  const frame = JSON.parse(completionFrame('c-2', false, null, { code: 'BOOM', message: 'no' }));
  assert.equal(frame.ok, false);
  assert.equal(frame.result, undefined);
  assert.equal(frame.error.code, 'BOOM');
});

test('a command is only runnable with an id and a method, because both are needed to act', () => {
  assert.equal(isRunnableCommand({ type: 'command', command: { id: 'a', method: 'browser.ping' } }), true);
  assert.equal(isRunnableCommand({ type: 'command', command: { method: 'browser.ping' } }), false);
  assert.equal(isRunnableCommand({ type: 'command', command: { id: 'a' } }), false);
  assert.equal(isRunnableCommand({ type: 'command', command: { id: '', method: 'a' } }), false);
});

test('a non-command frame is never runnable, so an ack or an error cannot execute anything', () => {
  assert.equal(isRunnableCommand({ type: 'ready' }), false);
  assert.equal(isRunnableCommand({ type: 'ack', command: { id: 'a', method: 'browser.ping' } }), false);
  assert.equal(isRunnableCommand(null), false);
});

test('a command arrives with params defaulted and a timeout that cannot be zero or negative', () => {
  const bare = normalizeCommand({ type: 'command', command: { id: 'a', method: 'browser.ping' } });
  assert.ok(bare, 'a command with id and method normalizes');
  assert.deepEqual(bare.params, {});
  assert.equal(bare.timeoutMs, 30000);

  const given = normalizeCommand({ type: 'command', command: { id: 'b', method: 'page.key', params: { key: 'a' }, timeoutMs: 9000 } });
  assert.ok(given, 'a command with params and timeout normalizes');
  assert.deepEqual(given.params, { key: 'a' });
  assert.equal(given.timeoutMs, 9000);

  const bad = normalizeCommand({ type: 'command', command: { id: 'c', method: 'x', timeoutMs: -5 } });
  assert.ok(bad, 'a negative timeout still normalizes');
  assert.equal(bad.timeoutMs, 30000);
});

test('only the ready frame unlocks work, because an open socket has not proven the device', () => {
  assert.equal(isReady({ type: 'ready' }), true);
  assert.equal(isReady({ type: 'command' }), false);
  assert.equal(isReady(null), false);
});

test('only an unauthorized handshake is fatal, because a timeout is answered by one retry', () => {
  assert.equal(isFatalClose(4001), true);
  assert.equal(isFatalClose(4002), false);
  assert.equal(isFatalClose(1006), false);
});



test('a frame near the product bound parses on the device side too', () => {
  assert.ok(FRAME_MAX_BYTES >= RESULT_BUDGET_BYTES + RESULT_ENVELOPE_BYTES);
  const frame = JSON.stringify({
    type: 'command',
    command: { id: 'cmd-big', method: 'page.read', params: { blob: 'y'.repeat(400 * 1024) } }
  });
  assert.equal(parseFrame(frame).ok, true);
});






test('a small completion stays a text frame', async () => {
  const frame = await encodeCompletionFrame('c-1', true, { ok: true }, null);
  assert.ok(typeof frame === 'string', 'a small completion stays text');
  assert.equal(JSON.parse(frame).commandId, 'c-1');
});

test('a large completion becomes a versioned gzip frame', async () => {
  const frame = await encodeCompletionFrame('c-2', true, { blob: 'civil-engineering-semantic-reader '.repeat(3000) }, null);
  assert.ok(frame instanceof Uint8Array, 'large completions must leave as binary');
  assert.equal(frame[0], 1, 'first byte is the frame version');
  assert.ok(frame.length < 20000, `98 KiB of text must shrink, got ${frame.length} bytes`);
});

test('a runtime without compression still sends text, never throws', async () => {
  const globals = globalThis as { CompressionStream?: typeof CompressionStream | undefined };
  const real = globals.CompressionStream;
  globals.CompressionStream = undefined;
  try {
    const frame = await encodeCompletionFrame('c-3', true, { blob: 'y'.repeat(100000) }, null);
    assert.equal(typeof frame, 'string');
  } finally {
    globals.CompressionStream = real;
  }
});

test('the device carries a four-megabyte frame', () => {
  assert.equal(FRAME_MAX_BYTES, 4 * 1024 * 1024);
});
