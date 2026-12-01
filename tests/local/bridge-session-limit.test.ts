import test from 'node:test';
import assert from 'node:assert/strict';

import { createBridgeServer } from '../../local/bridge-ws.js';
import { fakeCloud, pilotSession } from '../helpers/fake-cloud.ts';
import { createSocketClient } from '../../extension/lib/socket-client.js';

const TOKEN = 'b'.repeat(64);

function client(url: string, states: string[]) {
  return createSocketClient({
    url,
    token: TOKEN,
    deviceName: 'browser',
    execute: async (command) => ({ ok: true, result: { method: command.method } }),
    onState: (event) => { if (event?.status) states.push(event.status); }
  });
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test('the session allowance spent closes the socket, so the next session can start by itself', async () => {
  const reports: Array<Record<string, unknown>> = [];
  const bridge = createBridgeServer({
    cloud: fakeCloud({ open: pilotSession({ sessionAllowance: 1, dailyQuota: 10 }), reports }),
    port: 0,
    device: () => ({ deviceName: 'browser', token: TOKEN })
  });
  const { port } = await bridge.listen();
  const url = `ws://127.0.0.1:${port}`;
  const states: string[] = [];
  const first = client(url, states);
  first.start();
  try {
    const deadline = Date.now() + 5000;
    while (!bridge.linked() && Date.now() < deadline) await wait(25);
    assert.equal(bridge.linked(), true, 'the device is ready before the allowance is spent');

    const allowed = await bridge.send('tabs.list', {});
    assert.equal((allowed as { ok?: boolean }).ok, true, 'the first command fits in the allowance');

    const refused = await bridge.send('tabs.list', {}) as { ok?: boolean; error?: { code?: string } };
    assert.equal(refused.ok, false);
    assert.equal(refused.error?.code, 'PLAN_LIMIT_REACHED');

    const closedBy = Date.now() + 5000;
    while (bridge.linked() && Date.now() < closedBy) await wait(25);
    assert.equal(bridge.linked(), false, 'the spent session is closed, so the device reconnects instead of standing still');
  } finally {
    first.stop();
    await bridge.close();
  }
});
