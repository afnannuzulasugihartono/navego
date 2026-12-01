#!/usr/bin/env node


















import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openSession, installedBrowsers } from '../driver.js';
import { windowState } from '../window-focus.js';
import { dialogState, dialogType, dialogPress } from '../dialog.js';
import { createSessionStore } from '../sessions.js';
import { listPageWebSockets, openTab, closeTab } from '../transport.js';
import { bridgePort, bridgeReachable, closeBridgeTarget, listBridgeTargets, openBridgeTarget } from '../bridge.js';
import { guide } from '../agent-guide.js';
import { startStdio } from '../mcp-server.js';
import type { Driver, JsonRecord } from '../types.js';

const here = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(here, '..', 'package.json'), 'utf8')) as { version?: string; [key: string]: unknown };

const PORT = Number(process.env.NAVEGO_LOCAL_PORT || 9333);





async function bridged() {
  return bridgeReachable();
}

const store = createSessionStore({ openSession, port: PORT, viaBridge: null });
const open = (options: JsonRecord) => store.open(options);
const attach = () => store.attach();

async function resolveTab() {
  if (await bridged()) return (await listBridgeTargets()).map((page) => String(page.id));
  return (await listPageWebSockets(PORT)).map((page) => page.id);
}

const driver = {
  async tabs() {
    if (await bridged()) return listBridgeTargets();
    return (await listPageWebSockets(PORT)).map(({ id, url, title }) => ({ id, url, title }));
  },

  async open(url: string, options: { background?: boolean } = {}) {
    if (await bridged()) {
      const tab = await openBridgeTarget(url, { active: options.background === false });
      return { url, id: tab.id, port: bridgePort() };
    }
    const tab = await openTab(PORT, url);
    return { url, id: tab.id, port: PORT };
  },

  async close(tabId: unknown) {
    return store.closeTab(tabId, async (id) => await bridged() ? closeBridgeTarget(id) : closeTab(PORT, id));
  },

  async ask(method: unknown, params: unknown) {
    return (await attach()).ask(method, params);
  },

  async guide(topic: unknown) {
    return guide(topic);
  },

  async menuTree(options: unknown) {
    return (await attach()).menuTree(options);
  },

  async openMenu(options: unknown) {
    return (await attach()).openMenu(options);
  },




  async read(options?: { allowCaretMove?: boolean; allowVision?: boolean; maxChars?: unknown; selector?: unknown }) {
    return (await attach()).read(options);
  },

  async settle() {
    return (await attach()).settle();
  },

  async find(query: unknown) {
    return (await attach()).find(query);
  },

  async clickFraction(at: unknown) {
    return (await attach()).clickFraction(at);
  },

  async click(x: unknown, y: unknown, handle: unknown) {
    return (await attach()).click(x, y, handle);
  },

  async resolve(role: unknown, name: unknown) {
    return (await attach()).resolve(role, name);
  },

  async hover(x: unknown, y: unknown) {
    return (await attach()).hover(x, y);
  },

  async clickRow(role: unknown, name: unknown) {
    return (await attach()).clickRow(role, name);
  },

  async controls(limit: unknown) {
    return (await attach()).controls(limit);
  },

  async history(direction: unknown) {
    return (await attach()).history(direction);
  },

  async reload() {
    return (await attach()).reload();
  },

  async key(name: unknown, modifiers: unknown) {
    return (await attach()).key(name, modifiers);
  },

  async type(text: unknown) {
    return (await attach()).type(text);
  },

  async keys(events: unknown) {
    return (await attach()).keys(events);
  },

  async snapshot(limit: unknown) {
    return (await attach()).snapshot(limit);
  },

  async caretLine() {
    return (await attach()).caretLine();
  },

  async windowState() {
    return windowState();
  },


  async ensureFront(options: unknown) {
    return (await attach()).ensureFront(options);
  },

  async captureSized(options: unknown) {
    return (await attach()).captureSized(options);
  },

  async dialogState() {
    return dialogState();
  },

  async dialogType(text: unknown) {
    return dialogType(text);
  },

  async dialogPress(name: unknown) {
    return dialogPress(name);
  },

  async waitForRow(options: unknown) {
    return (await attach()).waitForRow(options);
  },

  async waitForText(text: unknown, options: unknown) {
    return (await attach()).waitForText(text, options);
  },

  async waitForStill(options: unknown) {
    return (await attach()).waitForStill(options);
  },

  async waitForUrl(options: unknown) {
    return (await attach()).waitForUrl(options);
  },

  async upload(options: unknown) {
    return (await attach()).upload(options);
  },

  async dropFile(options: unknown) {
    return (await attach()).dropFile(options);
  },

  async interceptFileChooser(enabled: unknown) {
    return (await attach()).interceptFileChooser(enabled);
  },

  async download(options: unknown) {
    return (await attach()).download(options);
  },

  async pageState() {
    return (await attach()).pageState();
  },

  async capture(options: unknown) {
    return (await attach()).capture(options);
  }
};






await bridgeReachable().catch(() => false);












startStdio({
  context: {
    driver: driver as unknown as Driver,
    open,
    resolveTab,
    sessionOptions: {},
    port: async () => (await bridged()) ? bridgePort() : PORT,
    version: pkg.version,
    browsers: installedBrowsers()
  }
});
