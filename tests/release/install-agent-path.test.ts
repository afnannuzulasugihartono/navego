import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { install, stageUnpackedArgs, unpackedLaunchArgs } from '../../local/install.js';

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

test('the staged copy is unpacked where a browser can load it without a click', () => {
  const args = stageUnpackedArgs('C:\\Navego\\Chrome\\navego.zip', 'C:\\Navego\\Chrome\\extension');
  assert.ok(args.join(' ').includes('Expand-Archive'));
  assert.ok(args.join(' ').includes('C:\\Navego\\Chrome\\navego.zip'));
  assert.ok(args.join(' ').includes('C:\\Navego\\Chrome\\extension'));
});

test('the launch carries the extension and the profile, and nothing else surprising', () => {
  const args = unpackedLaunchArgs('C:\\Navego\\Chrome\\extension', 'C:\\Users\\me\\Chrome\\User Data');
  assert.ok(args.includes('--load-extension=C:\\Navego\\Chrome\\extension'));
  assert.ok(args.includes('--user-data-dir=C:\\Users\\me\\Chrome\\User Data'));
  assert.ok(args.includes('--no-first-run'));
  assert.ok(!args.includes('about:blank'));
});

test('the install stages the unpacked build and starts the test browser with it', async () => {
  const { server, url } = await serveZip();
  const root = await mkdtemp(path.join(os.tmpdir(), 'navego-agent-install-'));
  const commands: string[] = [];
  const started: Array<{ cmd: string; args: string[] }> = [];
  try {
    const result = await install({
      platform: 'win32',
      env: { LOCALAPPDATA: root } as NodeJS.ProcessEnv,
      fetchImpl: fetch as typeof fetch,
      existsAt: (target) => target.includes('Chrome for Testing') || target.includes('chrome.exe') || target.includes('navego.zip') || target.includes('extension'),
      exec: (cmd, args) => {
        commands.push(`${cmd} ${args.join(' ')}`);
        if (cmd === 'powershell') {
          const destination = args[args.length - 1].match(/DestinationPath '([^']+)'/)?.[1] ?? '';
          mkdirSync(destination, { recursive: true });
          writeFileSync(path.join(destination, 'manifest.json'), '{}');
        }
        return '';
      },
      spawnImpl: (cmd, args) => {
        started.push({ cmd, args });
        return { unref: () => {} } as unknown as import('node:child_process').ChildProcess;
      },
      root
    });
    const testing = result.browsers.find((entry) => entry.id === 'chromeForTesting');
    assert.ok(testing, 'the test browser is named in the result');
    assert.ok(testing.staged, 'the unpacked build is staged where a browser can load it');
    assert.ok(commands.some((line) => line.startsWith('powershell') && line.includes('Expand-Archive')), 'the build is unpacked on disk');
    assert.equal(started.length, 1, 'the browser is started by the install, not by a person');
    assert.ok(started[0]?.args.some((arg) => arg.startsWith('--load-extension=')), 'and it is started with the extension loaded');
  } finally {
    server.close();
    await rm(root, { recursive: true, force: true });
  }
});
