import test from 'node:test';
import assert from 'node:assert/strict';

import { findBrowser, resolveBrowserExe } from '../../local/browsers.js';

test('the test browser on this machine resolves to the exe that exists', () => {
  const entry = findBrowser('chromeForTesting');
  assert.ok(entry, 'the test browser is a known entry');
  const exe = resolveBrowserExe(entry, { platform: 'win32' });
  assert.ok(exe, 'the exe is found on a machine that has one');
  assert.ok(exe.toLowerCase().endsWith('.exe'));
});

test('a browser that is not installed resolves to nothing', () => {
  const entry = findBrowser('brave');
  assert.ok(entry);
  const exe = resolveBrowserExe(entry, { platform: 'win32', exists: () => false, readdir: () => [] });
  assert.equal(exe, null, 'and the install does not claim a browser that is not there');
});
