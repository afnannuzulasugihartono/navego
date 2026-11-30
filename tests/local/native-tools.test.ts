// @last-edited: 2026-12-01 UTC+7.
// @title: native-tools - the tool surface an agent can use without guessing: a read that names every button, a click that finds a word, a type that names its field, and a tab that reloads and walks its history.
// @state: the controls a read carries, the scroll-then-click path, the named-field typing path, and the three tab lifecycle tools.
// @dependencies: node:test, strict, ../../local/browser-actions.js, ../../local/tools.js.

import test from 'node:test';
import assert from 'node:assert/strict';
import { runBrowserAction } from '../../local/browser-actions.js';
import { TOOLS } from '../../local/tools.js';
import type { Driver } from '../../local/types.js';

const toolByName = (name: string) => TOOLS.find((tool) => tool.name === name);

function fakeDriver(overrides: Record<string, unknown> = {}) {
  const calls: unknown[][] = [];
  const base: Record<string, unknown> = {
    calls,
    read: async () => ({ title: 't', url: 'https://example.test/', text: 'the whole page' }),
    controls: async () => [
      { role: 'button', name: 'Export', hidden: false, x: 10, y: 20 },
      { role: 'menuitem', name: 'Insert image', hidden: true, why: 'visibility:hidden' }
    ],
    scroll: async (options: unknown) => { calls.push(['scroll', options]); return { movedPx: 120 }; },
    find: async (query: unknown) => { calls.push(['find', query]); return [{ text: String(query), x: 44, y: 66 }]; },
    click: async (x: unknown, y: unknown) => { calls.push(['click', x, y]); return { x, y }; },
    clickRow: async (role: unknown, name: unknown) => { calls.push(['clickRow', role, name]); return { role, name, hit: 'ok' }; },
    type: async (text: string) => { calls.push(['type', text]); return { chars: text.length }; },
    append: async (text: string) => { calls.push(['append', text]); return { chars: text.length }; },
    reload: async () => { calls.push(['reload']); return { reloaded: true }; },
    history: async (direction: unknown) => { calls.push(['history', direction]); return { moved: direction, entries: 3, from: 1 }; },
    evaluate: async () => ({ x: 5, y: 6 })
  };
  return Object.assign(base, overrides) as unknown as Driver;
}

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

test('a read names the controls on the page and the ones the page hides', async () => {
  const answer = await runBrowserAction('browser_read_page', {}, deps(fakeDriver()));
  const payload = JSON.parse(textOf(answer));
  assert.equal(payload.controlsCount, 1);
  assert.equal(payload.controls[0].name, 'Export');
  assert.equal(payload.hiddenControlsCount, 1);
  assert.equal(payload.hiddenControls[0].name, 'Insert image');
  assert.equal(payload.hiddenControls[0].why, 'visibility:hidden');
});

test('clicking a word scrolls the page to it first and then clicks it there', async () => {
  const driver = fakeDriver();
  const answer = await runBrowserAction('browser_click', { text: 'Export' }, deps(driver));
  const calls = (driver as unknown as { calls: unknown[][] }).calls;
  assert.deepEqual(calls[0], ['scroll', { text: 'Export' }]);
  assert.deepEqual(calls[1], ['find', 'Export']);
  assert.deepEqual(calls[2], ['click', 44, 66]);
  assert.equal((answer as { x: number }).x, 44);
});

test('typing into a named field clicks that field first and reports where it typed', async () => {
  const driver = fakeDriver();
  const answer = await runBrowserAction('browser_type_text', { role: 'textbox', name: 'Search', text: 'navego' }, deps(driver));
  const calls = (driver as unknown as { calls: unknown[][] }).calls;
  assert.deepEqual(calls[0], ['clickRow', 'textbox', 'Search']);
  assert.deepEqual(calls[1], ['type', 'navego']);
  const payload = (answer as { typedInto: { how: string; name: string } });
  assert.equal(payload.typedInto.how, 'role');
  assert.equal(payload.typedInto.name, 'Search');
});

test('the three tab lifecycle tools reach the driver with their own road', async () => {
  const driver = fakeDriver();
  await runBrowserAction('browser_reload_tab', {}, deps(driver));
  await runBrowserAction('browser_go_back', {}, deps(driver));
  await runBrowserAction('browser_go_forward', {}, deps(driver));
  const calls = (driver as unknown as { calls: unknown[][] }).calls;
  assert.deepEqual(calls[0], ['reload']);
  assert.deepEqual(calls[1], ['history', 'back']);
  assert.deepEqual(calls[2], ['history', 'forward']);
});

test('the three tab lifecycle tools are on the surface with a tab to name', () => {
  for (const name of ['browser_reload_tab', 'browser_go_back', 'browser_go_forward']) {
    const tool = toolByName(name);
    assert.ok(tool, `${name} is on the surface`);
    assert.deepEqual(tool?.inputSchema.required, ['tabId']);
  }
});

test('the tools that changed say what they do in their own description', () => {
  const click = toolByName('browser_click');
  assert.match(click?.description ?? '', /text/);
  const type = toolByName('browser_type_text');
  assert.match(type?.description ?? '', /targetText/);
  const status = toolByName('browser_status');
  assert.match(status?.description ?? '', /linked/);
});
