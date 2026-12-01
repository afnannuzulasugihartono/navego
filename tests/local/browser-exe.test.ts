import test from 'node:test';
import assert from 'node:assert/strict';

import { findBrowser, resolveBrowserExe } from '../../local/browsers.js';

interface FakeEntry {
  name: string;
  isDirectory: () => boolean;
}

function fakeTree(dirs: Record<string, string[]>) {
  const exists = (target: string): boolean => {
    const key = target.replace(/\\/g, '/');
    if (key in dirs) return true;
    if (Object.keys(dirs).some((dir) => dir.startsWith(`${key}/`))) return true;
    const parts = key.split('/');
    const name = parts[parts.length - 1] ?? '';
    const parent = parts.slice(0, -1).join('/');
    return (dirs[parent] ?? []).includes(name);
  };
  const readdir = (target: string): FakeEntry[] => {
    const key = target.replace(/\\/g, '/');
    const names = dirs[key] ?? [];
    return names.map((name) => ({
      name,
      isDirectory: () => Object.keys(dirs).some((dir) => dir === `${key}/${name}` || dir.startsWith(`${key}/${name}/`))
    }));
  };
  return { exists, readdir };
}

test('the test browser on a machine that has one resolves to the exe that exists', () => {
  const entry = findBrowser('chromeForTesting');
  assert.ok(entry, 'the test browser is a known entry');
  const tree = fakeTree({
    'C:': ['Users'],
    'C:/Users': ['test'],
    'C:/Users/test': ['AppData'],
    'C:/Users/test/AppData': ['Local'],
    'C:/Users/test/AppData/Local': ['ms-playwright'],
    'C:/Users/test/AppData/Local/ms-playwright': ['chromium-1255'],
    'C:/Users/test/AppData/Local/ms-playwright/chromium-1255': ['chrome-win64'],
    'C:/Users/test/AppData/Local/ms-playwright/chromium-1255/chrome-win64': ['chrome.exe']
  });
  const exe = resolveBrowserExe(entry, {
    platform: 'win32',
    env: { LOCALAPPDATA: 'C:/Users/test/AppData/Local' } as NodeJS.ProcessEnv,
    exists: tree.exists,
    readdir: tree.readdir as unknown as (path: string) => import('node:fs').Dirent[]
  });
  assert.equal(exe, 'C:/Users/test/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe');
});

test('a browser that is not installed resolves to nothing', () => {
  const entry = findBrowser('brave');
  assert.ok(entry);
  const exe = resolveBrowserExe(entry, { platform: 'win32', exists: () => false, readdir: () => [] });
  assert.equal(exe, null, 'and the install does not claim a browser that is not there');
});
