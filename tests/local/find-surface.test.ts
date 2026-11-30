// @last-edited: 2026-12-01 UTC+7.
// @title: find-surface - the whole surface by default, and a search that names the road that answered.
// @state: read_page opens menus without a flag, carries headings and kinds; find/select/style reach the DOM and fall back to the application find.
// @dependencies: node:test, strict, ../../local/browser-actions.js.

import test from 'node:test';
import assert from 'node:assert/strict';
import { runBrowserAction } from '../../local/browser-actions.js';
import type { Driver } from '../../local/types.js';

const deps = (driver: Driver) => ({
  driver,
  driverFor: async () => driver,
  resolvedTab: async () => null,
  afterAction: async (_driver: unknown, action: unknown) => action,
  sessions: new Map(),
  lease: { release: async () => null },
  owner: 'test',
  fallback: null,
  browsers: [],
  burst: null,
  port: null
});

const textOf = (answer: unknown) => (answer as { content: Array<{ text: string }> }).content[0]?.text ?? '';

function base(overrides: Record<string, unknown> = {}): Driver {
  const calls: unknown[][] = [];
  const driver: Record<string, unknown> = {
    calls,
    read: async () => ({ title: 't', url: 'https://example.test/', text: 'the page' }),
    controls: async () => [
      { role: 'menuitem', name: 'File', kind: 'button', hidden: false, x: 10, y: 10 },
      { role: 'textbox', name: 'Search', kind: 'field', hidden: false, x: 20, y: 20 },
      { role: 'button', name: 'Download', kind: 'button', hidden: true, why: 'visibility:hidden' }
    ],
    evaluate: async (expression: string) => {
      if (expression.includes("querySelectorAll('h1")) return [{ level: 1, text: 'Title' }, { level: 2, text: 'Section' }];
      if (expression.includes('window.find(')) return { selected: true, text: 'Section', ranges: 1 };
      if (expression.includes('Math.round(window.scrollY)')) return 0;
      return null;
    },
    openMenu: async (options: unknown) => { calls.push(['openMenu', options]); return { opened: true, path: ['File'] }; },
    menuTree: async () => [{ depth: 0, name: 'File', state: 'branch' }, { depth: 1, name: 'Download', state: 'leaf' }],
    key: async (key: unknown, modifiers: unknown) => { calls.push(['key', key, modifiers]); return { key, modifiers }; },
    type: async (text: string) => { calls.push(['type', text]); return { chars: text.length }; }
  };
  return Object.assign(driver, overrides) as unknown as Driver;
}

test('read_page is the whole surface without a flag: menus opened, headings, kinds', async () => {
  const driver = base();
  const answer = await runBrowserAction('browser_read_page', {}, deps(driver));
  const payload = JSON.parse(textOf(answer));
  const calls = (driver as unknown as { calls: unknown[][] }).calls;
  assert.ok(calls.some(([name]) => name === 'openMenu'), 'a menu trigger opens without menus:true');
  assert.equal(payload.menusCount, 1);
  assert.deepEqual(payload.headings.map((h: { level: number }) => h.level), [1, 2]);
  assert.equal(payload.controls[0].kind, 'button');
  assert.equal(payload.controls[1].kind, 'field');
  assert.equal(payload.hiddenControls[0].why, 'visibility:hidden');
});

test('find_text answers from the DOM and selects the match', async () => {
  const driver = base({
    evaluate: async (expression: string) => {
      if (expression.includes('const NEEDLE')) return { matches: [{ index: 0, text: 'Section', source: 'text', x: 5, y: 6, w: 10, h: 8 }], count: 1 };
      if (expression.includes('window.find(')) return { selected: true, text: 'Section', ranges: 1 };
      return null;
    }
  });
  const answer = await runBrowserAction('browser_find_text', { text: 'Section' }, deps(driver));
  const payload = JSON.parse(textOf(answer));
  assert.equal(payload.found, true);
  assert.equal(payload.source, 'dom');
  assert.equal(payload.count, 1);
  assert.equal(payload.selected, true);
});

test('find_text falls back to the application find when the DOM holds nothing', async () => {
  let scrollCalls = 0;
  const driver = base({
    evaluate: async (expression: string) => {
      if (expression.includes('const NEEDLE')) return { matches: [], count: 0 };
      if (expression.includes('Math.round(window.scrollY)')) {
        scrollCalls += 1;
        return scrollCalls === 1 ? 0 : 42;
      }
      return null;
    }
  });
  const answer = await runBrowserAction('browser_find_text', { text: 'canvas words' }, deps(driver));
  const payload = JSON.parse(textOf(answer));
  const calls = (driver as unknown as { calls: unknown[][] }).calls;
  assert.equal(payload.source, 'app');
  assert.equal(payload.found, true);
  assert.deepEqual(calls.slice(0, 2), [['key', 'f', ['Control']], ['type', 'canvas words']]);
});

test('select_text uses the DOM selection, and apply_style sends the shortcut', async () => {
  const driver = base();
  const select = JSON.parse(textOf(await runBrowserAction('browser_select_text', { text: 'Section' }, deps(driver))));
  assert.equal(select.selected, true);
  assert.equal(select.source, 'dom');
  const style = JSON.parse(textOf(await runBrowserAction('browser_apply_style', { style: 'heading2' }, deps(driver))));
  const calls = (driver as unknown as { calls: unknown[][] }).calls;
  assert.equal(style.applied, 'heading2');
  assert.ok(calls.some(([name, key, mods]) => name === 'key' && key === '2' && Array.isArray(mods) && mods.includes('Alt')));
});

test('apply_style refuses a style it does not know', async () => {
  await assert.rejects(() => runBrowserAction('browser_apply_style', { style: 'sparkle' }, deps(base())), /apply_style needs one of/);
});