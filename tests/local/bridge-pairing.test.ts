import test from 'node:test';
import assert from 'node:assert/strict';

import { createBridgeServer } from '../../local/bridge-ws.js';
import { fakeCloud } from '../helpers/fake-cloud.ts';

const TOKEN = 'a'.repeat(64);

test('the bridge hands the machine its paired device so an extension can pair itself', async () => {
  const bridge = createBridgeServer({ cloud: fakeCloud(), port: 0, device: () => ({ deviceName: 'browser', token: TOKEN }) });
  const { port } = await bridge.listen();
  try {
    const response = await fetch(`http://127.0.0.1:${port}/pairing`);
    assert.equal(response.status, 200);
    const body = await response.json() as { ok?: boolean; deviceName?: string; token?: string };
    assert.equal(body.ok, true);
    assert.equal(body.deviceName, 'browser');
    assert.equal(body.token, TOKEN);
  } finally {
    await bridge.close();
  }
});

test('a machine with no paired device is told so instead of handed a guess', async () => {
  const bridge = createBridgeServer({ cloud: fakeCloud(), port: 0, device: () => null });
  const { port } = await bridge.listen();
  try {
    const response = await fetch(`http://127.0.0.1:${port}/pairing`);
    assert.equal(response.status, 404);
    const body = await response.json() as { ok?: boolean };
    assert.equal(body.ok, false);
  } finally {
    await bridge.close();
  }
});
