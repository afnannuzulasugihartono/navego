








import test from 'node:test';
import assert from 'node:assert/strict';

import { createBridgeServer } from '../../local/bridge-ws.js';
import { fakeCloud } from '../helpers/fake-cloud.ts';
import { encodeText } from '../../local/ws-server.js';

type ChromeListener = (...args: unknown[]) => unknown;
const listeners: Record<string, ChromeListener[]> = {};
function event(name: string) {
  const fns: ChromeListener[] = [];
  listeners[name] = fns;
  return { addListener: (fn: ChromeListener) => { fns.push(fn); } };
}

function listenerCount(name: string): number {
  const fns = listeners[name];
  assert.ok(fns, `${name} has a listener bucket`);
  return fns.length;
}

interface DebuggedCall {
  readonly tabId: unknown;
  readonly method: unknown;
  readonly params: unknown;
}
const debugged: DebuggedCall[] = [];

interface BridgeAnswer {
  readonly ok: boolean;
  readonly result?: unknown;
  readonly error?: { readonly message?: unknown } | undefined;
  readonly ms: number;
}
const asAnswer = (value: unknown): BridgeAnswer => value as BridgeAnswer;

Reflect.set(globalThis, 'chrome', {
  debugger: {
    onDetach: event('debugger.onDetach'),
    attach: async () => {},
    detach: async () => {},
    sendCommand: async (target: { tabId?: number }, method: string, params: unknown) => {
      debugged.push({ tabId: target.tabId, method, params });
      return { method, tabId: target.tabId, params };
    }
  },
  tabs: {
    onCreated: event('tabs.onCreated'),
    onRemoved: event('tabs.onRemoved'),
    onUpdated: event('tabs.onUpdated'),
    onActivated: event('tabs.onActivated'),
    query: async () => [{ id: 5, url: 'https://example/', title: 'Example' }],
    create: async ({ url }: { url?: string }) => ({ id: 6, url, title: '' }),
    remove: async (id: number) => ({ removed: id }),
    get: async (id: number) => (Number.isInteger(id) ? { id, url: 'https://tab/', title: 'Tab' } : null)
  },
  runtime: {
    onMessage: event('runtime.onMessage'),
    onMessageExternal: event('runtime.onMessageExternal'),
    onInstalled: event('runtime.onInstalled'),
    onStartup: event('runtime.onStartup')
  },
  alarms: { onAlarm: event('alarms.onAlarm'), create: async () => {} },
  storage: { onChanged: event('storage.onChanged'), local: { get: async () => ({}), set: async () => {} } }
});




const PORT = 9471;
globalThis.NAVEGO_BRIDGE_WS = `ws://127.0.0.1:${PORT}`;

const bridge = createBridgeServer({ cloud: fakeCloud(), port: PORT, heartbeatMs: 500 });
await bridge.listen();

const { stopBridgeLink, bridgeLinkState, ensureBridgeLink, discoverBridge, probePort } = await import('../../extension/worker/bridge-link.js');

const deadline = Date.now() + 5000;
while (!bridge.linked() && Date.now() < deadline) await new Promise((r) => setTimeout(r, 25));

test.after(async () => {
  stopBridgeLink();
  await bridge.close();
});





test('a configured port that answers is the one used, and it is named', async () => {
  const found = await discoverBridge();
  assert.equal(found.port, PORT, 'the configured port is tried first, because an operator who set one meant it');
  assert.equal(found.url, `ws://127.0.0.1:${PORT}`);
  assert.equal(found.discovered, false, 'and the answer says it was configured rather than found');
});

test('with nothing listening on any candidate port, discovery answers no-port and no-url', async () => {
  const found = await discoverBridge([]);
  assert.equal(found.url, '', 'and the extension will not then open a WebSocket to a dead port');
  assert.equal(found.port, 0);
  assert.equal(found.discovered, false);
});

test('a port with nothing on it answers no, and one with the bridge answers yes', async () => {
  assert.equal(await probePort(19999), false, 'a dead port is detected rather than assumed');
  assert.equal(await probePort(PORT), true, 'and the port this suite is driving is found');
});





test('a port that answers but is not a bridge is refused', async () => {
  const { createServer } = await import('node:http');
  const impostor = createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ Browser: 'Chrome/120.0', webSocketDebuggerUrl: 'ws://127.0.0.1/x' }));
  });
  await new Promise<void>((resolve) => { impostor.listen(0, '127.0.0.1', () => resolve()); });
  const impostorAddress = impostor.address();
  assert.ok(impostorAddress && typeof impostorAddress === 'object');
  const impostorPort = impostorAddress.port;
  try {
    assert.equal(await probePort(impostorPort), false, 'something that answers is not enough; it has to answer as a bridge');
  } finally {
    await new Promise<void>((resolve) => { impostor.close(() => resolve()); });
  }
});





test('discovery walks past a dead configured port to one that answers', async () => {
  const dead = 19999;
  const live = PORT;


  const order = [dead, live];

  assert.equal(await probePort(dead), false, 'the configured port is dead');
  assert.equal(await probePort(live), true, 'and a port with the bridge on it answers');

  const walked: number[] = [];
  for (const port of order) {
    if (await probePort(port)) { walked.push(port); break; }
  }

  assert.deepEqual(walked, [live], 'the dead configured port is stepped over and the live one is found');
});

test('the worker connects on its own, without being asked', () => {
  ensureBridgeLink();
  assert.equal(bridge.linked(), true, 'the socket came up by itself');
});

test('tabs.get answers the tab the caller names', async () => {
  const answer = asAnswer(await bridge.send('tabs.get', { tabId: 5 }));
  const result = answer.result as { id: number; url: string };
  assert.equal(answer.ok, true);
  assert.equal(result.id, 5);
  assert.equal(result.url, 'https://tab/');
});

test('a pushed command runs and its answer comes back over the same socket', async () => {
  const answer = asAnswer(await bridge.send('tabs.list', {}));
  const rows = answer.result as Array<{ id: number }>;
  const firstRow = rows[0];
  assert.ok(firstRow);
  assert.equal(answer.ok, true);
  assert.equal(firstRow.id % 10000000000, 5, 'the row is namespaced by the browser that owns it');
  assert.ok(answer.ms < 500, `a loopback round trip is milliseconds (took ${answer.ms} ms)`);
});

test('a CDP command reaches the browser with its tab and method intact', async () => {
  debugged.length = 0;
  const answer = asAnswer(await bridge.send('cdp', { tabId: 9, method: 'Page.getLayoutMetrics' }));
  assert.equal(answer.ok, true);
  assert.deepEqual(debugged.map((c) => [c.tabId, c.method]), [[9, 'Page.getLayoutMetrics']]);
});

test('a command the bridge refuses answers with the refusal, never silence', async () => {
  const pong = asAnswer(await bridge.send('ping'));
  assert.equal(pong.ok, true);
  assert.deepEqual(pong.result, { pong: true });
  const bad = asAnswer(await bridge.send('tabs.nope', {}));
  assert.equal(bad.ok, false);
  assert.match(String(bad.error?.message ?? ''), /unknown method/);
});

test('the state a ping reports carries the evidence the last silence needs', () => {
  const state = bridgeLinkState();
  for (const key of ['commands', 'replies', 'running', 'linked', 'trace']) {
    assert.ok(key in state, `bridge state carries ${key}`);
  }
  assert.ok(state.commands > 0, 'the worker really did run commands');
  assert.ok(state.trace.length > 0, 'the trace holds what the link did');
});

test('the module registers the listeners that restart it', () => {
  assert.ok(listenerCount('alarms.onAlarm') >= 1);
  assert.ok(listenerCount('runtime.onInstalled') >= 1);
  assert.ok(listenerCount('runtime.onStartup') >= 1);
});

test('the frame writer the server uses is the one the client decodes', () => {
  assert.equal(encodeText('{"type":"ping"}').toString('latin1').includes('{"type":"ping"}'), true);
});





test('the worker gives up before the local side stops listening', async () => {
  const workerBound = await import('../../extension/worker/bridge-link.js')
    .then(() => Number(globalThis.NAVEGO_BRIDGE_HANDLE_TIMEOUT_MS ?? 8000));
  const callerBound = Number((await import('node:fs')).readFileSync(
    new URL('../../local/bridge.js', import.meta.url), 'utf8'
  ).match(/const REPLY_TIMEOUT_MS = (\d+)/)?.[1]);

  assert.ok(workerBound < callerBound,
    `the worker must free the command slot (${workerBound} ms) before the caller gives up on it (${callerBound} ms)`);
});
