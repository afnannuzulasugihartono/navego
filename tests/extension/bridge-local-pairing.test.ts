import test from 'node:test';
import assert from 'node:assert/strict';

import { createBridgeServer } from '../../local/bridge-ws.js';
import { fakeCloud } from '../helpers/fake-cloud.ts';

type ChromeListener = (...args: unknown[]) => unknown;
const listeners: Record<string, ChromeListener[]> = {};
const event = (name: string) => {
  const fns: ChromeListener[] = [];
  listeners[name] = fns;
  return { addListener: (fn: ChromeListener) => { fns.push(fn); } };
};

const written: Record<string, unknown> = {};

Reflect.set(globalThis, 'chrome', {
  debugger: { onDetach: event('debugger.onDetach'), attach: async () => {}, detach: async () => {}, sendCommand: async () => ({}) },
  tabs: {
    onCreated: event('tabs.onCreated'),
    onRemoved: event('tabs.onRemoved'),
    onUpdated: event('tabs.onUpdated'),
    onActivated: event('tabs.onActivated'),
    query: async () => [],
    create: async () => ({ id: 1, url: '', title: '' }),
    remove: async () => ({}),
    get: async () => null
  },
  runtime: {
    onMessage: event('runtime.onMessage'),
    onMessageExternal: event('runtime.onMessageExternal'),
    onInstalled: event('runtime.onInstalled'),
    onStartup: event('runtime.onStartup')
  },
  alarms: { onAlarm: event('alarms.onAlarm'), create: async () => {} },
  storage: {
    onChanged: event('storage.onChanged'),
    local: {
      get: async () => ({}),
      set: async (values: Record<string, unknown>) => { Object.assign(written, values); }
    }
  }
});

const TOKEN = 'c'.repeat(64);
const PORT = 9473;
globalThis.NAVEGO_BRIDGE_WS = `ws://127.0.0.1:${PORT}`;

const bridge = createBridgeServer({ cloud: fakeCloud(), port: PORT, heartbeatMs: 500, device: () => ({ deviceName: 'browser', token: TOKEN }) });
await bridge.listen();

const { stopBridgeLink } = await import('../../extension/worker/bridge-link.js');

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test.after(async () => {
  stopBridgeLink();
  await bridge.close();
});

test('the extension takes the token the bridge serves and pairs itself', async () => {
  const deadline = Date.now() + 5000;
  while (!bridge.linked() && Date.now() < deadline) await wait(25);
  assert.equal(bridge.linked(), true, 'the extension is linked without anybody opening a popup');
  assert.equal(written.paired, true, 'the extension stored that it is paired');
  assert.equal(written.deviceToken, TOKEN, 'and the token came from the bridge, not from a guess');
  assert.equal(written.deviceName, 'browser');
});
