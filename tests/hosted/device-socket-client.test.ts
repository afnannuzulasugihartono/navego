













import test from 'node:test';
import assert from 'node:assert/strict';
import { createSocketClient, connectionPatch } from '../../extension/lib/socket-client.js';

class FakeSocket {
  static last: FakeSocket;
  static OPEN = 1;
  url: string;
  readyState: number;
  sent: string[];
  closes: number;
  onopen?: (() => void) | null;
  onmessage?: ((event: { data: unknown }) => void) | null;
  onclose?: ((event: { code: number; reason: string }) => void) | null;
  constructor(url: string) {
    this.url = url;
    this.readyState = 0;
    this.sent = [];
    this.closes = 0;
    FakeSocket.last = this;
  }
  open() { this.readyState = 1; this.onopen?.(); }
  receive(data: unknown) { this.onmessage?.({ data }); }
  send(text: string) { this.sent.push(text); }
  close() { this.closes += 1; this.readyState = 3; }
  peerClosing() { this.readyState = 2; }
  drop(code = 1006, reason = '') { this.readyState = 3; this.onclose?.({ code, reason }); }
}

function harness(overrides = {}) {
  const timers: any = [];
  const watchTimers: any = [];
  const states: any = [];
  const executed: any = [];
  const sockets: any = [];

  const client = createSocketClient({
    url: 'wss://bridge.example/socket',
    token: 'secret',
    deviceName: 'opera',
    WebSocketImpl: function (url: string) {
      const s = new FakeSocket(url);
      sockets.push(s);
      return s;
    } as unknown as typeof WebSocket,
    execute: async (command) => {
      executed.push(command);
      return { ok: true, result: { done: true } };
    },
    onState: (s) => states.push(s),
    setTimer: (fn, ms) => { timers.push({ fn, ms }); },
    setWatchTimer: (fn, ms) => { watchTimers.push({ fn, ms }); },
    ...overrides
  });

  return { client, timers, watchTimers, states, executed, sockets };
}




function runTicks(env: any, time: any, count: any, stepMs = 10000) {
  for (let tick = 0; tick < count; tick += 1) {
    time.now += stepMs;
    env.watchTimers[env.watchTimers.length - 1].fn();
  }
}

function trackTime() {
  return { now: 1000 };
}

test('an opening socket sends the handshake before anything else', () => {
  const { client, sockets } = harness();
  client.start();
  sockets[0].open();

  const first = JSON.parse(sockets[0].sent[0]);
  assert.equal(first.type, 'hello');
  assert.equal(first.token, 'secret');
  assert.equal(first.deviceName, 'opera');
});

test('work arriving before the bridge says ready is refused, because an open socket has not proven the device', async () => {
  const { client, sockets, executed } = harness();
  client.start();
  sockets[0].open();

  sockets[0].receive(JSON.stringify({ type: 'command', command: { id: 'c1', method: 'browser.ping' } }));
  await Promise.resolve();

  assert.deepEqual(executed, [], 'a command ran against an unproven identity');
});

test('after ready a command runs exactly once and its result goes back up the same socket', async () => {
  const { client, sockets, executed } = harness();
  client.start();
  sockets[0].open();
  sockets[0].receive(JSON.stringify({ type: 'ready' }));

  sockets[0].receive(JSON.stringify({ type: 'command', command: { id: 'c1', method: 'page.key', params: { key: 'a' } } }));
  await new Promise((r) => setImmediate(r));

  assert.equal(executed.length, 1);
  assert.equal(executed[0].method, 'page.key');

  const done = JSON.parse(sockets[0].sent[sockets[0].sent.length - 1]);
  assert.equal(done.type, 'complete');
  assert.equal(done.commandId, 'c1');
  assert.equal(done.ok, true);
});

test('a command that throws still produces a completion, so the bridge is never left waiting', async () => {
  const { client, sockets } = harness({
    execute: async () => { throw new Error('boom'); }
  });
  client.start();
  sockets[0].open();
  sockets[0].receive(JSON.stringify({ type: 'ready' }));
  sockets[0].receive(JSON.stringify({ type: 'command', command: { id: 'c2', method: 'page.key' } }));
  await new Promise((r) => setImmediate(r));

  const done = JSON.parse(sockets[0].sent[sockets[0].sent.length - 1]);
  assert.equal(done.ok, false);
  assert.match(done.error.message, /boom/);
});

test('a client with no network does not dial, and dials as soon as the network returns', () => {
  let online = false;
  const { client, sockets, timers } = harness({ isOnline: () => online });

  client.start();
  assert.equal(sockets.length, 0, 'no handshake is attempted while the browser is offline');

  const retry = timers[timers.length - 1];
  assert.ok(retry && retry.ms <= 10000, 'the client looks again shortly, without dialing');

  online = true;
  retry.fn();
  assert.equal(sockets.length, 1, 'the first dial happens as soon as the network is back');
});

test('a client that believes the network is down still dials eventually', () => {
  let online = false;
  const { client, sockets, timers } = harness({ isOnline: () => online });

  client.start();
  assert.equal(sockets.length, 0, 'no handshake is attempted while the browser says it is offline');
  for (let attempt = 0; attempt < 11; attempt += 1) {
    const retry = timers[timers.length - 1];
    assert.ok(retry, 'the client keeps a retry waiting');
    retry.fn();
  }
  assert.equal(sockets.length, 0, 'a browser that says it is offline is not dialled for a minute');

  online = true;
  const retry = timers[timers.length - 1];
  retry.fn();
  assert.equal(sockets.length, 1, 'and once it says it is online, the client dials');
});

test('a browser that says it is offline forever is still dialled after a minute', () => {
  let online = false;
  const { client, sockets, timers } = harness({ isOnline: () => online });

  client.start();
  for (let attempt = 0; attempt < 13; attempt += 1) {
    const retry = timers[timers.length - 1];
    retry.fn();
  }
  assert.equal(sockets.length, 1, 'a false offline reading cannot brick the device');
});

test('a dropped connection reconnects on a backoff that grows and is capped', () => {
  const { client, sockets, timers } = harness();
  client.start();
  sockets[0].open();
  sockets[0].receive(JSON.stringify({ type: 'ready' }));

  sockets[0].drop();
  assert.equal(timers.length, 1);
  const first = timers[0].ms;

  timers[0].fn();
  sockets[1].drop();
  assert.ok(timers[1].ms > first, 'backoff must grow, or a downed bridge is hammered');

  for (let i = 0; i < 12; i += 1) {
    const last = timers[timers.length - 1];
    last.fn();
    sockets[sockets.length - 1].drop();
  }
  assert.ok(timers[timers.length - 1].ms <= 30000, 'backoff must be capped');
});





test('a socket still in its handshake is detached rather than closed, so no console error is bought', () => {
  const { client } = harness();
  client.start();

  const connecting = FakeSocket.last;
  assert.equal(connecting.readyState, 0, 'the socket has not finished its handshake');

  client.stop();

  assert.equal(connecting.closes, 0, 'a connecting socket is not closed, because that aborts the TCP handshake Chrome already began');
  assert.equal(connecting.onopen, null, 'and its handlers are detached, so it can neither deliver a command nor schedule the retry its close would have');
  assert.equal(connecting.onclose, null);
});

test('a socket that has opened is closed, because that is the only way to end it', () => {
  const { client } = harness();
  client.start();

  const live = FakeSocket.last;
  live.open();
  client.stop();

  assert.equal(live.closes, 1, 'an open socket is closed - detaching it would leave the connection running with nobody listening');
});








test('an open socket resets the backoff, because the network is the thing the backoff guesses at', () => {
  const { client, sockets, timers, states } = harness();
  client.start();
  sockets[0].open();
  sockets[0].receive(JSON.stringify({ type: 'ready' }));

  sockets[0].drop();
  timers[0].fn();
  sockets[1].open();
  sockets[1].drop();
  assert.equal(timers[1].ms, timers[0].ms, 'a socket that opened proves the network, so the next wait starts over rather than growing');
  assert.ok(states.some((s: any) => s.status === 'reconnecting'), 'and the drop was still seen');
});



test('a socket that never opened keeps growing the backoff, so a downed bridge is not hammered', () => {
  const { client, sockets, timers } = harness();
  client.start();

  sockets[0].drop(1006, 'network went away');
  timers[0].fn();
  sockets[1].drop(1006, 'still away');
  assert.ok(timers[1].ms > timers[0].ms, 'the wait grows while the network says nothing');

  for (let i = 0; i < 12; i += 1) {
    timers[timers.length - 1].fn();
    sockets[sockets.length - 1].drop(1006, 'still away');
  }
  assert.ok(timers[timers.length - 1].ms <= 30000, 'and it is still capped');
});

test('a rejected handshake stops the device for good instead of retrying forever', () => {
  const { client, sockets, timers, states } = harness();
  client.start();
  sockets[0].open();

  sockets[0].drop(4001);
  assert.equal(timers.length, 0, 'no retry after the bridge refuses this device');
  assert.ok(states.some((s: any) => s.status === 'rejected'));
});





test('a timed out handshake reconnects with backoff instead of stopping the device', () => {
  const { client, sockets, timers, states } = harness();
  client.start();
  sockets[0].open();

  sockets[0].drop(4002, 'handshake timeout');
  assert.equal(timers.length, 1, 'a timed out handshake scheduled no retry');
  assert.ok(states.some((s: any) => s.status === 'reconnecting'));

  timers[0].fn();
  assert.equal(sockets.length, 2, 'the retry never opened a new socket');
  sockets[1].open();
  const hello = JSON.parse(sockets[1].sent[0]);
  assert.equal(hello.type, 'hello');
});

test('a malformed frame is ignored rather than allowed to throw inside the socket', async () => {
  const { client, sockets, executed } = harness();
  client.start();
  sockets[0].open();
  sockets[0].receive(JSON.stringify({ type: 'ready' }));

  sockets[0].receive('not json at all');
  sockets[0].receive('{}');
  await new Promise((r) => setImmediate(r));

  assert.deepEqual(executed, []);
});

test('send refuses before ready, so a stored completion cannot race the handshake', () => {
  const { client, sockets } = harness();
  client.start();
  sockets[0].open();

  assert.equal(client.isReady(), false);
  assert.equal(client.send(JSON.stringify({ type: 'complete', commandId: 'x' })), false);
});



test('a stored completion goes out on the reconnected socket once the bridge is ready again', () => {
  const { client, sockets, timers } = harness();
  client.start();
  sockets[0].open();
  sockets[0].receive(JSON.stringify({ type: 'ready' }));

  sockets[0].drop();
  timers[0].fn();
  sockets[1].open();
  sockets[1].receive(JSON.stringify({ type: 'ready' }));

  assert.equal(client.send(JSON.stringify({ type: 'complete', commandId: 'c-lost' })), true);

  const last = JSON.parse(sockets[1].sent[sockets[1].sent.length - 1]);
  assert.equal(last.type, 'complete');
  assert.equal(last.commandId, 'c-lost');
});




test('a command that is still running blocks the next one, so work stays ordered', async () => {
  const order: any = [];
  let release: () => void = () => { };
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const { client, sockets } = harness({
    execute: async (command: any) => {
      order.push(`start:${command.id}`);
      if (command.id === 'first') await gate;
      order.push(`end:${command.id}`);
      return { ok: true, result: {} };
    }
  });

  client.start();
  sockets[0].open();
  sockets[0].receive(JSON.stringify({ type: 'ready' }));
  sockets[0].receive(JSON.stringify({ type: 'command', command: { id: 'first', method: 'page.key' } }));
  await new Promise((r) => setImmediate(r));
  sockets[0].receive(JSON.stringify({ type: 'command', command: { id: 'second', method: 'page.key' } }));
  await new Promise((r) => setImmediate(r));

  assert.deepEqual(order, ['start:first'], 'the second command started before the first finished');

  release();
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));

  assert.deepEqual(order, ['start:first', 'end:first', 'start:second', 'end:second']);
});

test('a dropped socket keeps the work it already took, so a completion is not lost', async () => {
  const executed: any = [];
  const { client, sockets, timers } = harness({
    execute: async (command: any) => {
      executed.push(command.id);
      return { ok: true, result: {} };
    }
  });

  client.start();
  sockets[0].open();
  sockets[0].receive(JSON.stringify({ type: 'ready' }));
  sockets[0].receive(JSON.stringify({ type: 'command', command: { id: 'lost', method: 'page.key' } }));
  await new Promise((r) => setImmediate(r));

  sockets[0].drop();
  timers[0].fn();
  sockets[1].open();
  sockets[1].receive(JSON.stringify({ type: 'ready' }));
  await new Promise((r) => setImmediate(r));

  assert.ok(executed.includes('lost'), 'work taken before the drop was thrown away');
});

test('stop ends a drain that is already running, so queued work is not run for a stopped device', async () => {
  const executed: any = [];
  let release: () => void = () => { };
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const { client, sockets } = harness({
    execute: async (command: any) => {
      executed.push(command.id);
      if (command.id === 'running') await gate;
      return { ok: true, result: {} };
    }
  });

  client.start();
  sockets[0].open();
  sockets[0].receive(JSON.stringify({ type: 'ready' }));
  sockets[0].receive(JSON.stringify({ type: 'command', command: { id: 'running', method: 'page.key' } }));
  await new Promise((r) => setImmediate(r));
  sockets[0].receive(JSON.stringify({ type: 'command', command: { id: 'queued', method: 'page.key' } }));
  await new Promise((r) => setImmediate(r));

  client.stop();
  release();
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));

  assert.deepEqual(executed, ['running'], 'a stopped device went on to run work it had already been given');
});




test('a dropped socket says why, so a reconnect loop is not silent', () => {
  const { client, sockets, states } = harness();
  client.start();
  sockets[0].open();
  sockets[0].receive(JSON.stringify({ type: 'ready' }));

  sockets[0].drop(1011, 'service restarting');

  const dropped = states.filter((s: any) => s.status === 'reconnecting').pop();
  assert.ok(dropped, 'the close carried no reason at all');
  assert.equal(dropped.code, 1011);
  assert.match(dropped.reason || '', /./, 'a numeric code with no text is still no explanation');
});






test('a ping is answered, because a one-way keepalive cannot detect a dead bridge', () => {
  const { client, sockets } = harness();
  client.start();
  sockets[0].open();
  sockets[0].receive(JSON.stringify({ type: 'ready' }));
  const before = sockets[0].sent.length;

  sockets[0].receive(JSON.stringify({ type: 'ping', serverTime: '2026-10-12T00:00:00.000Z' }));

  const reply = sockets[0].sent.slice(before).map((text: any) => JSON.parse(text));
  assert.equal(reply.length, 1, 'the device read a keepalive and said nothing back');
  assert.equal(reply[0].type, 'pong');
});









test('a socket that stops hearing anything is torn down and replaced', () => {
  const time = trackTime();
  const env = harness({ now: () => time.now });
  const { client, sockets } = env;
  client.start();
  sockets[0].open();
  sockets[0].receive(JSON.stringify({ type: 'ready' }));
  assert.equal(client.isReady(), true);

  runTicks(env, time, 10);

  assert.ok(sockets.length >= 2, 'a silent socket was never replaced');
  assert.equal(client.isReady(), false, 'the device still believes a dead peer is ready');
});

test('a ping from the bridge is proof the peer is alive, so the deadline resets', () => {
  const time = trackTime();
  const env = harness({ now: () => time.now });
  const { client, sockets } = env;
  client.start();
  sockets[0].open();
  sockets[0].receive(JSON.stringify({ type: 'ready' }));

  for (let round = 0; round < 4; round += 1) {
    runTicks(env, time, 4, 5000);
    sockets[sockets.length - 1].receive(JSON.stringify({ type: 'ping', serverTime: 'now' }));
  }

  assert.equal(sockets.length, 1, 'a device that keeps hearing from the bridge was still replaced');
  assert.equal(client.isReady(), true);
});




test('a connected socket reports ready and stamps the moment it connected', () => {
  assert.deepEqual(connectionPatch({ status: 'connected' }, '2026-10-12T00:00:00.000Z'), {
    status: 'ready',
    lastConnectedAt: '2026-10-12T00:00:00.000Z',
    lastError: null
  });
});

test('an error frame reports only its message, because the socket it arrived on is alive', () => {
  const patch = connectionPatch({ status: 'error', message: 'Dispatch failed.' }, 'stamp');
  assert.equal(patch.lastError, 'Bridge: Dispatch failed.');
  assert.equal(patch.status, undefined, 'an error frame must not rewrite the connection status');
  assert.equal(patch.lastConnectedAt, undefined, 'an error is not a fresh connection');
});

test('a rejected handshake says the bridge refused this device, not a code', () => {
  const patch = connectionPatch({ status: 'rejected', code: 4001, reason: 'unauthorized' }, 'stamp');
  assert.equal(patch.status, 'rejected');
  assert.equal(patch.lastError, 'Bridge refused this device.');
});

test('a dropped socket carries its reason into the reported state', () => {
  const patch = connectionPatch({ status: 'reconnecting', code: 1006, reason: '' }, 'stamp');
  assert.equal(patch.status, 'reconnecting');
  assert.ok(patch.lastError, 'the drop carries a reason');
  assert.match(patch.lastError, /1006/);
});

test('a stale socket reports reconnecting, because a new socket is already opening', () => {
  const patch = connectionPatch({ status: 'stale', silenceMs: 61400 }, 'stamp');
  assert.equal(patch.status, 'reconnecting');
  assert.ok(patch.lastError, 'the stale socket says how long it was silent');
  assert.match(patch.lastError, /61400/);
});

test('a fresh attempt never erases why the previous one ended', () => {
  const patch = connectionPatch({ status: 'connecting' }, 'stamp');
  assert.equal(patch.status, 'connecting');
  assert.equal('lastError' in patch, false,
    'connecting clears the error, so a reconnect cycle reports nothing');
});






test('tearing down a socket the peer is already closing sends no second close', () => {
  const time = trackTime();
  const env = harness({ now: () => time.now });
  const { client, sockets } = env;
  client.start();
  sockets[0].open();
  sockets[0].receive(JSON.stringify({ type: 'ready' }));
  sockets[0].peerClosing();

  runTicks(env, time, 10);

  assert.equal(sockets[0].closes, 0, 'a close was sent on a socket already closing');
  assert.ok(sockets.length >= 2, 'the dead socket was kept because its close was skipped');
});

test('stop does not close a socket that is already closed', () => {
  const { client, sockets } = harness();
  client.start();
  sockets[0].open();
  sockets[0].drop();

  client.stop();

  assert.equal(sockets[0].closes, 0, 'stop closed an already closed socket');
});






test('an idle socket past its age is replaced before the platform kills it', () => {
  const time = trackTime();
  const env = harness({ now: () => time.now });
  const { client, sockets, states } = env;
  client.start();
  sockets[0].open();
  sockets[0].receive(JSON.stringify({ type: 'ready' }));

  for (let tick = 0; tick < 14; tick += 1) {
    sockets[sockets.length - 1].receive(JSON.stringify({ type: 'ping', serverTime: 'now' }));
    runTicks(env, time, 1);
  }

  assert.ok(sockets.length >= 2, 'an aged socket was never recycled');
  assert.ok(states.some((s: any) => s.status === 'recycling'), 'the recycle reported no reason');
  assert.equal(sockets[0].closes, 1, 'the old socket was abandoned, not closed cleanly');

  const replacement = sockets[sockets.length - 1];
  replacement.open();
  const hello = JSON.parse(replacement.sent[0]);
  assert.equal(hello.type, 'hello', 'the replacement never handshaked');
});

test('a socket past its age keeps serving while a command is running', async () => {
  let release: () => void = () => { };
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const executed: any = [];
  const time = trackTime();
  const env = harness({
    now: () => time.now,
    execute: async (command: any) => {
      executed.push(command.id);
      await gate;
      return { ok: true, result: {} };
    }
  });
  const { client, sockets } = env;
  client.start();
  sockets[0].open();
  sockets[0].receive(JSON.stringify({ type: 'ready' }));
  sockets[0].receive(JSON.stringify({ type: 'command', command: { id: 'long', method: 'page.read' } }));
  await new Promise((r) => setImmediate(r));

  for (let tick = 0; tick < 14; tick += 1) {
    sockets[sockets.length - 1].receive(JSON.stringify({ type: 'ping', serverTime: 'now' }));
    runTicks(env, time, 1);
  }

  assert.equal(sockets.length, 1, 'a running command was interrupted for a recycle');

  release();
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  runTicks(env, time, 1);

  assert.ok(sockets.length >= 2, 'the overdue socket was kept after its command finished');
  assert.deepEqual(executed, ['long']);
});

test('a recycled socket reports reconnecting with no error, because nothing failed', () => {
  const patch = connectionPatch({ status: 'recycling', ageMs: 121000 }, 'stamp');
  assert.equal(patch.status, 'reconnecting');
  assert.equal(patch.lastError, null);
});

test('stop leaves nothing running, so a paused worker does not keep a socket alive', () => {
  const { client, sockets, states } = harness();
  client.start();
  sockets[0].open();
  sockets[0].receive(JSON.stringify({ type: 'ready' }));

  client.stop();
  assert.ok(states.some((s: any) => s.status === 'stopped'));
  assert.equal(client.isOpen(), false);
  assert.equal(client.isReady(), false);
});
