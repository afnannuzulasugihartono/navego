import test from 'node:test';
import assert from 'node:assert/strict';
import type { ChildProcess } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { uninstall, installStateFile, writeInstallState, EXTENSION_ID } from '../../local/install.js';

const noSpawn = () => ({ unref() {} }) as unknown as ChildProcess;
const absentKey = () => { const error = new Error('Unable to find the specified registry key or value.') as Error & { status: number }; error.status = 1; throw error; };

test('the uninstall removes the extension from the browser the install started, with no click', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'navego-uninstall-agent-'));
  const home = await mkdtemp(path.join(os.tmpdir(), 'navego-uninstall-home-'));
  try {
    await writeInstallState(root, {
      browser: 'chrome',
      exe: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      port: 9333,
      profileDir: path.join(root, 'profile'),
      extensionId: EXTENSION_ID,
      version: '1.8.4',
      installedAt: '2026-12-02T00:00:00.000Z'
    });
    const removals: Array<{ port: number; id: string }> = [];
    const closes: number[] = [];
    const result = await uninstall({
      platform: 'win32',
      env: { LOCALAPPDATA: root, NAVEGO_HOME: home } as NodeJS.ProcessEnv,
      exec: absentKey,
      spawnImpl: noSpawn,
      root,
      home,
      uninstallOverCdp: async (input) => {
        removals.push(input);
        return { removed: true };
      },
      closeBrowserImpl: async ({ port }) => {
        closes.push(port);
        return { closed: true };
      },
      waitForClosedImpl: async () => true
    });
    assert.deepEqual(removals, [{ port: 9333, id: EXTENSION_ID }], 'the extension id is removed over the debugging protocol');
    assert.deepEqual(closes, [9333], 'and the browser the install started is closed');
    assert.match(result.message, /removed ofgemipoobcnbjkfanmofjbdonjapmgl from the browser on port 9333 with no click/);
    assert.match(result.message, /closed the browser on port 9333/);
    await assert.rejects(() => readFile(installStateFile(root), 'utf8'), /ENOENT/, 'and the install state is gone');
  } finally {
    await rm(root, { recursive: true, force: true });
    await rm(home, { recursive: true, force: true });
  }
});

test('a machine with no recorded install says so instead of pretending it removed something', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'navego-uninstall-bare-'));
  const home = await mkdtemp(path.join(os.tmpdir(), 'navego-uninstall-bare-home-'));
  try {
    await mkdir(root, { recursive: true });
    const result = await uninstall({
      platform: 'win32',
      env: { LOCALAPPDATA: root, NAVEGO_HOME: home } as NodeJS.ProcessEnv,
      exec: absentKey,
      spawnImpl: noSpawn,
      root,
      home,
      uninstallOverCdp: async () => { throw new Error('must not be called without a recorded browser'); },
      closeBrowserImpl: async () => { throw new Error('must not be called without a recorded browser'); },
      waitForClosedImpl: async () => true
    });
    assert.match(result.message, /not recorded - no install state was found/);
    assert.equal(result.ok, true);
  } finally {
    await rm(root, { recursive: true, force: true });
    await rm(home, { recursive: true, force: true });
  }
});
