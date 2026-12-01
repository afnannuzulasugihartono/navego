

















export function findOn(page: JsonRecord, query: unknown) {
  return page.evaluate(`(() => {
    const needle = ${JSON.stringify(String(query).toLowerCase())};
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
    const out = [];
    for (let node = walker.currentNode; node && out.length < 25; node = walker.nextNode()) {
      const own = Array.from(node.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join('');
      if (!own.toLowerCase().includes(needle)) continue;
      const r = node.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      out.push({ text: own.slice(0, 80), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) });
    }
    return out;
  })()`);
}






import { guide } from './agent-guide.js';
import { createFocusGuard } from './focus-guard.js';
import type { Driver, JsonRecord } from './types.js';

const isRecord = (value: unknown): value is JsonRecord => typeof value === 'object' && value !== null && !Array.isArray(value);










export type SessionDriver = Omit<Driver, 'open' | 'tabs'>;

export function asDriver(session: JsonRecord): SessionDriver {



  const focusGuard = createFocusGuard({
    read: () => session.windowState(),
    focus: (match) => session.focusWindow(match)
  });



  return {
    read: (options?: unknown) => session.read(options),
    surfaceProfile: () => session.surfaceProfile(),
    evaluate: (expression) => session.evaluate(expression),
    settle: () => session.settle(),
    ask: (method, params) => session.ask(method, params),
    find: (query) => findOn(session, query),
    click: async (x, y, handle = null) => (handle ? session.clickHandle(handle) : session.clickAt(x, y)),
    resolve: (role, name) => session.resolveRow({ role, name }),
    clickFraction: (at) => session.clickFraction(at),
    hasFocus: () => session.hasFocus(),
    ensureFront: (options) => focusGuard({ ...(isRecord(options) ? options : {}), hasFocus: () => session.hasFocus() }),
    captureSized: (options) => session.captureSized(isRecord(options) ? options : {}),
    navigate: (url) => session.navigate(url),
    guide: async (topic) => guide(topic),
    menuTree: (options) => session.menuTree(isRecord(options) ? options : {}),
    openMenu: (options) => session.openMenu(isRecord(options) ? options : {}),
    hover: (x, y) => session.hover(x, y),
    clickRow: async (role, name) => {
      const row = await session.resolveRow({ role, name });
      if (!row.handle) {
        const at = await session.clickAt(row.x, row.y);
        return { role: row.role, name: row.name, x: row.x, y: row.y, hit: at.hit };
      }
      const at = await session.clickHandle(row.handle);
      return { role: row.role, name: row.name, ...at };
    },
    key: (name, modifiers) => session.key(name, modifiers),
    type: (text) => session.type(text),
    append: (text) => session.append(text),
    scroll: (options) => session.scroll(isRecord(options) ? options : {}),
    computed: (options) => session.computed(isRecord(options) ? options : {}),
    controls: (limit) => session.controls(limit === undefined ? {} : { limit }),
    history: (direction) => session.history(direction),
    reload: () => session.reload(),
    keys: (events) => session.keys(events),
    snapshot: (limit) => session.snapshot(limit === undefined ? {} : { limit }),
    pageState: () => session.pageState(),
    pageLook: (options) => session.pageLook?.(isRecord(options) ? options : {}) ?? null,
    caretLine: () => session.caretLine(),
    windowState: () => session.windowState(),
    dialogState: () => session.dialogState(),
    dialogType: (text) => session.dialogType(text),
    dialogPress: (name) => session.dialogPress(name),
    waitForRow: (options) => session.waitForRow(options),
    waitForText: (text, options) => session.waitForText(text, options),
    waitForStill: (options) => session.waitForStill(options),
    waitForUrl: (options) => session.waitForUrl(options),
    upload: (options) => session.upload(options),
    dropFile: (options) => session.dropFile(options),
    interceptFileChooser: (enabled) => session.interceptFileChooser(enabled),
    download: (options) => session.download(options),
    capture: (options) => session.capture(options),
    front: () => session.front(),
    close: () => session.close()
  };
}

export interface SessionStoreOptions {
  openSession: (options: JsonRecord) => Promise<JsonRecord>;
  port: number;
  browserId?: string | undefined;
  viaBridge?: string | null | undefined;
}

export function createSessionStore({ openSession, port, browserId, viaBridge = null }: SessionStoreOptions) {
  const sessions = new Map<unknown, Driver>();
  let fronted: unknown = null;

  async function open(options: JsonRecord = {}) {
    const { url: targetUrl, targetId: named, background, ...rest } = options;
    const key = targetUrl ?? named ?? '';
    if (!sessions.has(key)) {

      const session = await openSession({ port, id: browserId, launch: false, tabUrl: targetUrl ?? null, targetId: named ?? null, viaBridge, ...rest });
      sessions.set(key, asDriver(session) as unknown as Driver);
    }
    const driver = sessions.get(key);
    if (!driver) throw new Error(`the session for ${String(key)} was not opened`);



    if (background !== true && key !== fronted) {
      fronted = key;
      await driver.front().catch(() => null);
    }
    return driver;
  }

  const attach = () => open({});

  async function closeTab(tabId: unknown, closeTransport: (id: unknown) => Promise<unknown>) {
    void sessions.get(tabId)?.close?.();
    sessions.delete(tabId);
    if (fronted === tabId) fronted = null;
    return closeTransport(tabId);
  }

  return { open, attach, closeTab };
}
