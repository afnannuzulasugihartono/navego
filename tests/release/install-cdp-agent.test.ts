import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { cdpLaunchArgs, install } from '../../local/install.js';

const bytes = Buffer.from('zip-payload-of-the-navego-build-for-tests');

const zipFetch = (payload: Buffer): typeof fetch => {
  const digest = crypto.createHash('sha256').update(payload).digest('hex');
  return (async (_url: string | URL | Request, opts: { method?: string } = {}) => {
    if (opts.method === 'HEAD') return { ok: true, status: 200, headers: { get: () => digest } } as unknown as Response;
    return { ok: true, status: 200, headers: { get: () => digest }, arrayBuffer: async () => payload.buffer.slice(payload.byteOffset, payload.byteOffset + payload.byteLength) } as unknown as Response;
  }) as typeof fetch;
};

test('the launch carries the debugging port and the agent profile', () => {
  const args = cdpLaunchArgs({ port: 9333, userDataDir: 'C:\\Navego\\profile' });
  assert.ok(args.includes('--remote-debugging-port=9333'));
  assert.ok(args.includes('--user-data-dir=C:\\Navego\\profile'));
  assert.ok(args.includes('about:blank'));
});

test('the agent path installs the extension over the debugging protocol with no click', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'navego-cdp-install-'));
  const started: Array<{ cmd: string; args: string[] }> = [];
  try {
    const report = await install({
      platform: 'win32',
      env: { LOCALAPPDATA: root } as NodeJS.ProcessEnv,
      fetchImpl: zipFetch(bytes),
      existsAt: (target) => {
        const flat = target.replace(/\\/g, '/').toLowerCase();
        return flat.includes('google/chrome/application/chrome.exe') || flat.includes('navego.zip') || flat.includes('extension');
      },
      exec: (cmd, args) => {
        if (cmd === 'powershell') {
          const destination = args[args.length - 1]?.match(/DestinationPath '([^']+)'/)?.[1] ?? '';
          mkdirSync(destination, { recursive: true });
          writeFileSync(path.join(destination, 'manifest.json'), '{}');
        }
        return '';
      },
      spawnImpl: (cmd, args) => {
        started.push({ cmd, args });
        return { unref: () => {} } as unknown as import('node:child_process').ChildProcess;
      },
      agentInstall: true,
      loadUnpacked: async ({ port, path: extensionPath }) => {
        assert.ok(extensionPath.includes('extension'), 'the staged build is what gets loaded');
        assert.ok(port > 0, 'the browser answers on the port the launch opened');
        return { loaded: true, id: 'ofgemipoobcnbjkfanmofjbdonjapmgl', name: 'Navego', version: '1.8.2' };
      },
      waitForBrowserImpl: async () => {},
      freePortImpl: async () => 9333,
      root
    });
    const chrome = report.browsers.find((entry) => entry.id === 'chrome');
    assert.ok(chrome, 'the everyday browser is named in the result');
    assert.equal(chrome.installed, 'Navego 1.8.2 (ofgemipoobcnbjkfanmofjbdonjapmgl)');
    assert.equal(started.length, 1, 'one browser was started');
    assert.ok(started[0]?.args.some((arg) => arg.startsWith('--remote-debugging-port=')), 'and it answers the debugging protocol');
    assert.match(report.message, /installed Navego 1\.8\.2 \(ofgemipoobcnbjkfanmofjbdonjapmgl\) over the debugging protocol with no clicks/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

const extensionId = 'ofgemipoobcnbjkfanmofjbdonjapmgl';

const stateFor = (root: string, port: number) => writeFile(path.join(root, 'install-state.json'), JSON.stringify({
  browser: 'chrome',
  exe: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  port,
  profileDir: path.join(root, 'profile'),
  extensionId,
  version: '9.9.9',
  installedAt: '2026-12-02T00:00:00.000Z'
}));

test('a second install sees the running install and starts nothing', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'navego-cdp-already-'));
  try {
    await stateFor(root, 9333);
    const report = await install({
      platform: 'win32',
      root,
      existsAt: (target) => target.toLowerCase().includes('chrome.exe'),
      agentInstall: true,
      listExtensionsImpl: async () => [{ id: extensionId, name: 'Navego', version: '9.9.9' }],
      spawnImpl: () => { throw new Error('a second browser must not start'); },
      freePortImpl: async () => { throw new Error('a second port must not be asked for'); },
      loadUnpacked: async () => { throw new Error('the extension must not be loaded twice'); }
    });
    assert.equal(report.ok, true);
    assert.equal(report.browsers.length, 0);
    assert.match(report.message, /Navego 9\.9\.9 \(ofgemipoobcnbjkfanmofjbdonjapmgl\) is already installed in the browser on port 9333; nothing to do\./);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('a recorded browser that lost the extension is reused, not duplicated', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'navego-cdp-reuse-'));
  const payload = Buffer.from('zip-payload-of-the-navego-build-for-tests');
  try {
    await stateFor(root, 9444);
    const started: number[] = [];
    const loaded: number[] = [];
    const report = await install({
      platform: 'win32',
      root,
      existsAt: (target) => {
        const flat = target.replace(/\\/g, '/').toLowerCase();
        return flat.includes('google/chrome/application/chrome.exe') || flat.includes('extension');
      },
      exec: (cmd, args) => {
        if (cmd === 'powershell') {
          const destination = args[args.length - 1]?.match(/DestinationPath '([^']+)'/)?.[1] ?? '';
          mkdirSync(destination, { recursive: true });
          writeFileSync(path.join(destination, 'manifest.json'), '{}');
        }
        return '';
      },
      fetchImpl: zipFetch(payload),
      agentInstall: true,
      listExtensionsImpl: async () => [],
      spawnImpl: (_cmd, args) => {
        started.push(Number(args.find((arg) => arg.startsWith('--remote-debugging-port='))?.split('=')[1]));
        return { unref: () => {} } as unknown as import('node:child_process').ChildProcess;
      },
      waitForBrowserImpl: async () => {},
      freePortImpl: async () => 9999,
      loadUnpacked: async ({ port }) => {
        loaded.push(port);
        return { loaded: true, id: extensionId, name: 'Navego', version: '9.9.9' };
      }
    });
    assert.deepEqual(started, [], 'the browser on the recorded port is not duplicated');
    assert.deepEqual(loaded, [9444], 'the extension lands in the browser the install already started');
    assert.equal(report.ok, true);
    const state = JSON.parse(await readFile(path.join(root, 'install-state.json'), 'utf8')) as { port: number; version: string };
    assert.equal(state.port, 9444);
    assert.equal(state.version, '9.9.9');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('a successful agent install is ok even when the registry refused the key', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'navego-cdp-policy-'));
  const payload = Buffer.from('zip-payload-of-the-navego-build-for-tests');
  try {
    const report = await install({
      platform: 'win32',
      root,
      existsAt: (target) => {
        const flat = target.replace(/\\/g, '/').toLowerCase();
        return flat.includes('google/chrome/application/chrome.exe') || flat.includes('extension');
      },
      exec: (cmd, args) => {
        if (cmd === 'reg') throw new Error('Access is denied.');
        if (cmd === 'powershell') {
          const destination = args[args.length - 1]?.match(/DestinationPath '([^']+)'/)?.[1] ?? '';
          mkdirSync(destination, { recursive: true });
          writeFileSync(path.join(destination, 'manifest.json'), '{}');
        }
        return '';
      },
      fetchImpl: zipFetch(payload),
      agentInstall: true,
      spawnImpl: () => ({ unref: () => {} } as unknown as import('node:child_process').ChildProcess),
      waitForBrowserImpl: async () => {},
      freePortImpl: async () => 9333,
      loadUnpacked: async () => ({ loaded: true, id: extensionId, name: 'Navego', version: '9.9.9' })
    });
    assert.equal(report.ok, true);
    assert.match(report.message, /policy entry not written/);
    assert.match(report.message, /installed Navego 9\.9\.9 \(ofgemipoobcnbjkfanmofjbdonjapmgl\) over the debugging protocol with no clicks/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
