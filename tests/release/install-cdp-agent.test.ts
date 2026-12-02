import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { cdpLaunchArgs, install } from '../../local/install.js';

const bytes = Buffer.from('zip-payload-of-the-navego-build-for-tests');

const serveZip = async () => {
  const sha = crypto.createHash('sha256').update(bytes).digest('hex');
  const server = http.createServer((req, res) => {
    if (req.method === 'HEAD') { res.setHeader('x-opera-sha256', sha); res.end(); return; }
    res.setHeader('Content-Type', 'application/zip');
    res.end(bytes);
  });
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', () => resolve()); });
  const address = server.address();
  if (!address || typeof address === 'string') assert.fail('server did not bind a port');
  return { server, url: `http://127.0.0.1:${address.port}/navego.zip` };
};

test('the launch carries the debugging port and the agent profile', () => {
  const args = cdpLaunchArgs({ port: 9333, userDataDir: 'C:\\Navego\\profile' });
  assert.ok(args.includes('--remote-debugging-port=9333'));
  assert.ok(args.includes('--user-data-dir=C:\\Navego\\profile'));
  assert.ok(args.includes('about:blank'));
});

test('the agent path installs the extension over the debugging protocol with no click', async () => {
  const { server } = await serveZip();
  const root = await mkdtemp(path.join(os.tmpdir(), 'navego-cdp-install-'));
  const started: Array<{ cmd: string; args: string[] }> = [];
  try {
    const report = await install({
      platform: 'win32',
      env: { LOCALAPPDATA: root } as NodeJS.ProcessEnv,
      fetchImpl: fetch as typeof fetch,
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
      waitForBrowserImpl: async () => true,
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
    server.close();
    await rm(root, { recursive: true, force: true });
  }
});
