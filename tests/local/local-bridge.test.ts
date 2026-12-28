process.env.NAVEGO_BRIDGE_TOKEN = 'test-bridge-token';

import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request as httpRequest } from 'node:http';

import {
  bridgeAddress,
  bridgeReachable,
  closeBridge,
  closeBridgeTarget,
  connectBridgeTarget,
  leaseTab,
  listBridgeTargets,
  openBridgeTarget,
  releaseTab,
  waitForBridgeLink
} from '../../local/bridge.js';
import { createCdpClient } from '../../local/cdp.js';
import { createBridgeServer } from '../../local/bridge-ws.js';
import type { SocketCommand } from '../../extension/lib/socket-protocol.js';
import { fakeCloud, pilotSession, startFakeCloud } from '../helpers/fake-cloud.ts';
import { createSocketClient } from '../../extension/lib/socket-client.js';

process.env.NAVEGO_BRIDGE_PORT = '0';





let meter: any = null;
test.before(async () => {
  meter = await startFakeCloud();
  process.env.NAVEGO_CLOUD_URL = meter.url;
});
test.after(async () => {
  delete process.env.NAVEGO_CLOUD_URL;
  await meter?.close();
});

const sleep = (ms: any) => new Promise((resolve) => setTimeout(resolve, ms));




import { scriptedDevice } from '../helpers/scripted-device.ts';





const live: any = [];
test.afterEach(async () => {
  for (const device of live.splice(0)) await device.stop();
  await closeBridge();
});

interface LeaseAnswer {
  ok?: boolean;
  granted?: boolean;
  holder?: { owner?: string };
}

async function startDevice(handle: (command: SocketCommand) => unknown, options: { deaf?: boolean } = {}) {
  const { url } = await bridgeAddress();
  const device = scriptedDevice(url, handle, options);
  live.push(device);
  await device.connected;
  const deadline = Date.now() + 3000;
  while (!(await waitForBridgeLink({ timeoutMs: 50 })) && Date.now() < deadline) await sleep(25);
  assert.equal(await waitForBridgeLink({ timeoutMs: 200 }), true, 'the device came up');
  return device;
}

test('a session waits for its device instead of failing a slow extension', async () => {
  const { port } = await bridgeAddress();
  assert.ok(port > 0, 'the bridge listened on a port of its own');
  assert.equal(await waitForBridgeLink({ timeoutMs: 60 }), false, 'nobody home yet');

  const device = scriptedDevice(`ws://127.0.0.1:${port}`, () => []);
  live.push(device);
  await device.connected;

  assert.equal(await waitForBridgeLink({ timeoutMs: 500 }), true);
});

test('tab operations round-trip through the device', async () => {
  const seen: any = [];
  await startDevice((command: any) => {
    seen.push(command);
    if (command.method === 'tabs.list') return [{ id: 7, url: 'https://x/', title: 'X' }];
    if (command.method === 'tabs.open') return { id: 8, url: command.params.url, title: '' };
    return { id: command.params.tabId, closed: true };
  });

  const listed = await listBridgeTargets();
  assert.equal(listed.length, 1);
  const listedTarget = listed[0];
  assert.ok(listedTarget, 'the bridge listed a target');
  assert.equal(Number(listedTarget.id) % 10000000000, 7, 'the listed target is namespaced by the browser that owns it');
  assert.deepEqual({ url: listedTarget.url, title: listedTarget.title }, { url: 'https://x/', title: 'X' });
  const opened = await openBridgeTarget('https://y/');
  assert.equal(Number(opened.id) % 10000000000, 8, 'an opened tab answers in that browser\'s namespace');
  assert.deepEqual({ url: opened.url, title: opened.title }, { url: 'https://y/', title: '' },
    'an opened tab answers with the same shape a listed one has');
  assert.equal(Number(opened.id) >= 10000000000, true);
  assert.deepEqual(await closeBridgeTarget(opened.id), { id: 8, closed: true },
    'closing a namespaced target reaches the browser that owns it, with its own local id');

  const operations = seen.filter((command: any) => command.method !== 'ping').map((command: any) => command.method);
  assert.deepEqual(operations, ['tabs.list', 'tabs.open', 'tabs.close'], 'one vocabulary, in order');
  assert.ok(seen.every((command: any) => typeof command.id === 'string' && command.id.length > 0),
    'every command carries an id the completion can settle against');
});




test('a CDP client drives through the bridge transport and closes cleanly', async () => {
  const device = await startDevice(() => ({ value: 42 }));
  const cdp = createCdpClient(connectBridgeTarget(77));

  const out = await cdp.send('Runtime.evaluate', { expression: '6*7' });

  assert.deepEqual(out, { value: 42 });
  assert.equal(device.seen.at(-1).params.tabId, 77);
  assert.equal(device.seen.at(-1).params.method, 'Runtime.evaluate');

  cdp.close();
  assert.equal(cdp.closed, true);
  await assert.rejects(() => cdp.send('Page.bringToFront', {}), /closed/);
});

test('two sessions on one tab do not steal each other replies', async () => {
  await startDevice(async (command: any) => {
    if (command.params.method === 'slow') await sleep(150);
    return { echo: command.params.method };
  });

  const first = createCdpClient(connectBridgeTarget(77));
  const second = createCdpClient(connectBridgeTarget(77));

  const order: any = [];
  const slow = first.send('slow', {}).then((value) => { order.push('first'); return value; });
  const quick = second.send('quick', {}).then((value) => { order.push('second'); return value; });

  assert.deepEqual(await Promise.all([slow, quick]), [{ echo: 'slow' }, { echo: 'quick' }]);
  assert.deepEqual(order, ['second', 'first'], 'the answers came back out of order');
  first.close();
  second.close();
});

test('an extension error arrives as a CDP error rather than silence', async () => {
  await startDevice(() => {
    throw new Error('No such tab');
  });

  const cdp = createCdpClient(connectBridgeTarget(99));
  await assert.rejects(() => cdp.send('Page.bringToFront', {}), /No such tab/);
  cdp.close();
});

test('a call with nobody home is named at once instead of hanging', async () => {
  const started = Date.now();
  await assert.rejects(() => listBridgeTargets(), /extension is not connected/);
  assert.ok(Date.now() - started < 3000, 'the one fix is named in milliseconds, not after a wait');
});

test('a call in flight when the device goes is named too', async () => {
  const device = await startDevice(() => new Promise(() => {}));

  const cdp = createCdpClient(connectBridgeTarget(4));
  const hanging = cdp.send('Page.bringToFront', {});
  await sleep(120);
  await device.stop();

  await assert.rejects(() => hanging, /disconnected|still in flight/);
  cdp.close();
});

test('a device that connects but answers nothing fails on the proof, not the command', async () => {
  await startDevice(() => [], { deaf: true });

  const started = Date.now();
  await assert.rejects(() => listBridgeTargets({ timeoutMs: 30000 }), /liveness proof/);
  const waited = Date.now() - started;
  assert.ok(waited < 12000, `the proof named it in ${waited} ms, not the 30000 ms command timeout`);
});

test('a CDP call is proved before it is sent, like every other command', async () => {
  const device = await startDevice(() => ({ value: 1 }));

  const cdp = createCdpClient(connectBridgeTarget(5));
  await cdp.send('Runtime.evaluate', { expression: '1' });

  assert.equal(device.seen[0].method, 'ping', 'the liveness proof goes first');
  assert.equal(device.seen[1].params.method, 'Runtime.evaluate');
  cdp.close();
});

test('a command refused for the spent session allowance is retried after the extension reconnects', async () => {
  const cloud = await startFakeCloud({ open: pilotSession({ sessionAllowance: 1, dailyQuota: 10 }) });
  const previousCloud = process.env.NAVEGO_CLOUD_URL;
  process.env.NAVEGO_CLOUD_URL = cloud.url;
  try {
    await closeBridge();
    process.env.NAVEGO_BRIDGE_PORT = '0';
    const { url } = await bridgeAddress();
    let runs = 0;
    const client = createSocketClient({
      url,
      token: 'c'.repeat(64),
      deviceName: 'retry-browser',
      execute: async (command) => {
        if (command.method === 'ping') return { pong: true };
        if (command.method === 'cdp') {
          runs += 1;
          return { value: 7 };
        }
        return {};
      }
    });
    live.push({ stop: async () => client.stop() });
    client.start();
    const deadline = Date.now() + 5000;
    while (!(await waitForBridgeLink({ timeoutMs: 50 })) && Date.now() < deadline) await sleep(25);
    assert.equal(await waitForBridgeLink({ timeoutMs: 500 }), true);

    const cdp = createCdpClient(connectBridgeTarget(77));
    assert.deepEqual(await cdp.send('Runtime.evaluate', { expression: '7' }), { value: 7 });
    assert.deepEqual(await cdp.send('Runtime.evaluate', { expression: '7' }), { value: 7 });
    assert.equal(runs, 2, 'the refused command was never run on the spent session; it ran once on the fresh one');
    cdp.close();
  } finally {
    await closeBridge();
    if (previousCloud === undefined) delete process.env.NAVEGO_CLOUD_URL;
    else process.env.NAVEGO_CLOUD_URL = previousCloud;
    await cloud.close();
  }
});












function upgradeStatus(port: number, origin?: string): Promise<number | undefined> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string> = {
      Connection: 'Upgrade',
      Upgrade: 'websocket',
      'Sec-WebSocket-Version': '13',
      'Sec-WebSocket-Key': 'AAAAAAAAAAAAAAAAAAAAAA=='
    };
    if (origin !== undefined) headers.Origin = origin;
    const req = httpRequest({ host: '127.0.0.1', port, path: '/', headers });
    const guard = setTimeout(() => {
      req.destroy();
      reject(new Error(`the upgrade for ${origin} was never answered`));
    }, 3000);
    const settle = (status: number | undefined) => {
      clearTimeout(guard);
      resolve(status);
    };
    req.on('upgrade', (res, socket) => { socket.destroy(); settle(res.statusCode); });
    req.on('response', (res) => { res.resume(); settle(res.statusCode); });
    req.on('error', (error) => { clearTimeout(guard); reject(error); });
    req.end();
  });
}

test('the origin Chrome sends is the origin the bridge accepts', async () => {
  const { port } = await bridgeAddress();

  for (const id of ['ofgemipoobcnbjkfanmofjbdonjapmgl', 'ohbbpamcljckmjhcpkcmefdobkoeaick']) {
    assert.equal(await upgradeStatus(port, `chrome-extension://${id}`), 101,
      `the installed extension ${id} must be able to reach the bridge`);
  }
  assert.equal(await upgradeStatus(port, 'http://127.0.0.1'), 101, 'the loopback itself is allowed');
  assert.equal(await upgradeStatus(port, 'http://localhost'), 101, 'and so is localhost by name');
});





test('a lookalike host and an ordinary site are both refused', async () => {
  const { port } = await bridgeAddress();

  assert.notEqual(await upgradeStatus(port, 'https://notlocalhost'), 101, 'a suffix is not a host');
  assert.notEqual(await upgradeStatus(port, 'https://example.com'), 101, 'a site is not a client');
  assert.notEqual(await upgradeStatus(port, 'chrome-extension://someotherextensionid'), 101,
    'another extension is not this one');
});






test('a port held by something that is not a bridge is named, and freeing it heals the next try', async () => {
  const squatter = createServer((_req, res) => res.end());
  await new Promise<void>((resolve) => squatter.listen(0, '127.0.0.1', () => resolve()));
  const squatterAddress = squatter.address();
  if (squatterAddress === null || typeof squatterAddress === 'string') throw new Error('the squatter bound no port');
  const taken = squatterAddress.port;
  process.env.NAVEGO_BRIDGE_PORT = String(taken);
  try {
    await assert.rejects(() => bridgeAddress(), /held by another process that is not a bridge/);
  } finally {
    await new Promise((resolve) => squatter.close(resolve));
    process.env.NAVEGO_BRIDGE_PORT = '0';
  }
  const { port } = await bridgeAddress();
  assert.ok(port > 0, 'the next try listened instead of reusing the dead server');
});




test('a trusted window skips the proof ping, and zero trust proves every call', async () => {
  const device = await startDevice(() => [{ id: 7, url: 'https://x/', title: 'X' }]);
  const previous = process.env.NAVEGO_BRIDGE_TRUST_MS;
  try {
    delete process.env.NAVEGO_BRIDGE_TRUST_MS;
    await listBridgeTargets();
    await listBridgeTargets();
    assert.equal(device.pings(), 2, 'without trust every call proves');

    process.env.NAVEGO_BRIDGE_TRUST_MS = '50';
    await sleep(80);
    await listBridgeTargets();
    assert.equal(device.pings(), 3, 'an expired window proves again');
    await listBridgeTargets();
    assert.equal(device.pings(), 3, 'a trusted call sends no ping');
  } finally {
    if (previous === undefined) delete process.env.NAVEGO_BRIDGE_TRUST_MS;
    else process.env.NAVEGO_BRIDGE_TRUST_MS = previous;
  }
});






test('a port held by a stranger is named, not swallowed into a wrong pipe', async () => {
  const squatter = createServer((_req, res) => res.end());
  await new Promise<void>((resolve) => squatter.listen(0, '127.0.0.1', () => resolve()));
  const squatterAddress = squatter.address();
  if (squatterAddress === null || typeof squatterAddress === 'string') throw new Error('the squatter bound no port');
  const taken = squatterAddress.port;
  process.env.NAVEGO_BRIDGE_PORT = String(taken);
  try {
    await assert.rejects(() => bridgeReachable(), /held by another process that is not a bridge/,
      'a conflict must name itself instead of answering "no extension"');
  } finally {
    await new Promise((resolve) => squatter.close(resolve));
    process.env.NAVEGO_BRIDGE_PORT = '0';
  }
});













test('a driver that loses the port adopts the bridge that won it', async () => {
  const owner = createBridgeServer({ cloud: fakeCloud(), port: 0, heartbeatMs: 50 });
  const { port } = await owner.listen();
  const device = scriptedDevice(`ws://127.0.0.1:${port}/`, () => [{ id: 11, url: 'https://y/', title: 'Y' }]);
  live.push(device);
  await device.connected;
  const until = Date.now() + 3000;
  while (!owner.linked() && Date.now() < until) await sleep(25);
  assert.equal(owner.linked(), true, 'the owner has a device');

  process.env.NAVEGO_BRIDGE_PORT = String(port);
  try {
    assert.equal(await bridgeReachable(), true, 'the loser sees the link the winner holds');
    const tabs = await listBridgeTargets();
    assert.equal(tabs.length, 1);
    const adopted = tabs[0];
    assert.ok(adopted, 'the adopted bridge listed its target');
    assert.equal(Number(adopted.id) % 10000000000, 11, 'the listed target is namespaced by the browser that owns it');
    assert.equal(adopted.url, 'https://y/');
    assert.equal(adopted.title, 'Y');

    await device.stop();
    const started = Date.now();
    await assert.rejects(() => listBridgeTargets(), /extension is not connected|liveness proof/,
      'a dead device is named instead of waited out');
    assert.ok(Date.now() - started < 5000, 'and named without burning the command budget');

    const revived = scriptedDevice(`ws://127.0.0.1:${port}/`, () => [{ id: 12, url: 'https://z/', title: 'Z' }]);
    live.push(revived);
    await revived.connected;
    const until = Date.now() + 3000;
    while (!owner.linked() && Date.now() < until) await sleep(25);
    assert.equal(await bridgeReachable(), true, 'the guest sees the link come back');
    const again = await listBridgeTargets();
    assert.equal(again.length, 1);
    const revivedTarget = again[0];
    assert.ok(revivedTarget, 'the revived browser listed its target');
    assert.equal(Number(revivedTarget.id) % 10000000000, 12, 'the revived browser owns the target it names');
    assert.equal(revivedTarget.url, 'https://z/');
  } finally {
    await closeBridge();
    await owner.close();
    process.env.NAVEGO_BRIDGE_PORT = '0';
  }
});





test('the exported lease calls read the same table the door serves', async () => {
  process.env.NAVEGO_BRIDGE_PORT = '0';
  try {
    const granted = (await leaseTab('12', 'agent-a', 5000)) as LeaseAnswer;
    assert.equal(granted.granted, true, 'a free tab is granted to the agent that asked');
    assert.equal(granted.holder?.owner, 'agent-a');

    const refused = (await leaseTab('12', 'agent-b')) as LeaseAnswer;
    assert.equal(refused.granted, false, 'a second agent is refused');
    assert.equal(refused.holder?.owner, 'agent-a', 'and the refusal names the holder');

    const renewed = (await leaseTab('12', 'agent-a')) as LeaseAnswer;
    assert.equal(renewed.granted, true, 'the holder asks again and keeps its tab');

    const evicted = (await releaseTab('12', 'agent-b')) as LeaseAnswer;
    assert.equal(evicted.granted, false, 'another agent cannot release it');
    assert.equal(((await leaseTab('12', 'agent-b')) as LeaseAnswer).granted, false, 'and the claim stands');

    const released = (await releaseTab('12', 'agent-a')) as LeaseAnswer;
    assert.equal(released.granted, true, 'the holder releases');
    assert.equal(((await leaseTab('12', 'agent-b')) as LeaseAnswer).granted, true, 'and the tab is free for the next agent');
  } finally {
    await closeBridge();
    process.env.NAVEGO_BRIDGE_PORT = '0';
  }
});

test('the lease door grants a free tab, refuses a held one, and frees it on release', async () => {
  const owner = createBridgeServer({ cloud: fakeCloud(), port: 0 });
  const { port } = await owner.listen();
  const ask = async (body: Record<string, unknown>): Promise<LeaseAnswer> => {
    const response = await fetch(`http://127.0.0.1:${port}/lease`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-opera-bridge-token': 'test-bridge-token' },
      body: JSON.stringify(body)
    });
    return (await response.json()) as LeaseAnswer;
  };
  try {
    const first = await ask({ action: 'claim', tabId: '12', owner: 'agent-a', ttlMs: 5000 });
    assert.equal(first.ok, true);
    assert.equal(first.granted, true, 'a free tab is granted to the agent that asked');
    assert.equal(first.holder?.owner, 'agent-a');

    const second = await ask({ action: 'claim', tabId: '12', owner: 'agent-b' });
    assert.equal(second.granted, false, 'a held tab is refused');
    assert.equal(second.holder?.owner, 'agent-a', 'and the refusal names the holder');

    const again = await ask({ action: 'claim', tabId: '12', owner: 'agent-a' });
    assert.equal(again.granted, true, 'the holder renews its own claim');

    const foreign = await ask({ action: 'release', tabId: '12', owner: 'agent-b' });
    assert.equal(foreign.granted, false, 'another agent cannot evict the holder');
    assert.equal((await ask({ action: 'claim', tabId: '12', owner: 'agent-b' })).granted, false, 'and the claim stands');

    const released = await ask({ action: 'release', tabId: '12', owner: 'agent-a' });
    assert.equal(released.granted, true, 'the holder releases');
    assert.equal((await ask({ action: 'claim', tabId: '12', owner: 'agent-b' })).granted, true, 'and the tab is free');

    const refused = await fetch(`http://127.0.0.1:${port}/lease`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-opera-bridge-token': 'test-bridge-token' },
      body: JSON.stringify({ action: 'claim' })
    });
    assert.equal(refused.status, 400, 'a claim with no tab and no owner is a malformed ask');
  } finally {
    await owner.close();
  }
});
