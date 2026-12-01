// decisions.json -> extension-tabs-open-contract-01




































// decisions.json -> extension-local-pairing-01
import { log } from '../lib/log.js';
import { createSocketClient } from '../lib/socket-client.js';
import { PRODUCT_VERSION, safeUrl } from '../lib/protocol.js';
import { instanceId } from './instance-id.js';
import { releaseDebuggerSession, releaseIdleDebuggerSessions } from '../lib/debugger-session.js';
import { withDebugger } from './capture.js';
import { getConfig } from './utils.js';
import { isRecord } from '../lib/guards.js';





const CONFIGURED_WS = globalThis.NAVEGO_BRIDGE_WS || 'ws://127.0.0.1:9451';
const CANDIDATE_PORTS = [9451, 19451, 9333, 9222];
const NO_STORE_GET = { method: 'GET', cache: 'no-store' as const };





export const probePort = async (port: number): Promise<boolean> => {




  try {
    const response = await fetch(`http://127.0.0.1:${port}/health`, NO_STORE_GET);
    if (!response.ok) return false;
    const body: unknown = await response.json();
    return isRecord(body) && body.ok === true && Array.isArray(body.devices);
  } catch {
    return false;
  }
};








export async function discoverBridge(candidates: number[] | null = null): Promise<{ url: string; port: number; discovered: boolean }> {
  const configured = /^ws:\/\/127\.0\.0\.1:(\d+)/.exec(CONFIGURED_WS);
  const order = candidates !== null
    ? candidates
    : (configured ? [Number(configured[1]), ...CANDIDATE_PORTS.filter((p) => p !== Number(configured[1]))] : CANDIDATE_PORTS);
  for (const port of order) {
    if (await probePort(port)) return { url: `ws://127.0.0.1:${port}`, port, discovered: port !== Number(configured?.[1] ?? -1) };
  }
  return { url: '', port: 0, discovered: false };
}

async function adoptLocalPairing(baseUrl: string): Promise<Awaited<ReturnType<typeof getConfig>> | null> {
  try {
    const response = await fetch(`${baseUrl.replace(/^ws/, 'http')}/pairing`, NO_STORE_GET);
    if (!response.ok) return null;
    const body: unknown = await response.json();
    if (!isRecord(body) || body.ok !== true) return null;
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    const deviceName = typeof body.deviceName === 'string' ? body.deviceName.trim() : '';
    if (!/^[a-f0-9]{64}$/i.test(token) || !deviceName) return null;
    await chrome.storage.local.set({
      paired: true,
      deviceName,
      deviceToken: token,
      deviceId: typeof body.deviceId === 'string' ? body.deviceId : ''
    });
    return await getConfig();
  } catch {
    return null;
  }
}

const BRIDGE_ALARM = 'opera-bridge-link';
const DEBUGGER_IDLE_MS = 60000;

type BridgeSocketClient = ReturnType<typeof createSocketClient>;

let running = false;
let generation = 0;
let client: BridgeSocketClient | null = null;
let bridgePort = 0;
let bridgeUrl = '';

const stats: { commands: number; replies: number; alarms: number; failures: number; lastError: string | null } = { commands: 0, replies: 0, alarms: 0, failures: 0, lastError: null };
let trace: Array<{ at: number; event: string }> = [];
let startedAt = Date.now();

const debuggerSessions = new Map<number, { tabId: number; attached: boolean }>();

function sessionFor(tabId: number): { tabId: number; attached: boolean } {
  let session = debuggerSessions.get(tabId);
  if (!session) {
    session = { tabId, attached: false };
    debuggerSessions.set(tabId, session);
  }
  return session;
}

function note(event: string): void {
  trace = [...trace.slice(-11), { at: Date.now(), event }];
}




export function bridgeLinkState() {
  return {
    ...stats,
    running,
    linked: client ? client.isReady() : false,
    port: bridgePort,
    url: bridgeUrl,
    trace: trace.map((entry) => ({ ms: entry.at - startedAt, event: entry.event }))
  };
}

function publicBridgeTab(tab?: chrome.tabs.Tab | undefined) {
  return { id: tab?.id, url: tab?.url ?? '', title: tab?.title ?? '' };
}







function handleTimeoutMs() {
  return Number(globalThis.NAVEGO_BRIDGE_HANDLE_TIMEOUT_MS ?? 8000);
}

function withHandleTimeout<T>(promise: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`bridge: no answer from the tab within ${handleTimeoutMs()} ms`)), handleTimeoutMs());
  });
  return Promise.race([promise.finally(() => clearTimeout(timer)), timeout]);
}




async function runCommand(command: Record<string, unknown>) {
  const method = String(command.method || '');
  const params = isRecord(command.params) ? command.params : {};

  if (method === 'ping') return { pong: true };

  if (method === 'tabs.list') {
    const all = await chrome.tabs.query(params.currentWindow ? { currentWindow: true } : {});
    return all.map(publicBridgeTab);
  }
  if (method === 'tabs.open') {
    const url = safeUrl(params.url);
    if (url === null) throw new Error('bridge: tabs.open needs an http(s) url');

    const created = await chrome.tabs.create({ url, active: params.background === true ? false : params.active === true });
    return publicBridgeTab(created);
  }
  if (method === 'tabs.get') {
    const tabId = Number(params.tabId);
    if (!Number.isInteger(tabId)) throw new Error(`bridge: tabs.get needs an integer tabId, got ${params.tabId}`);
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab) throw new Error(`bridge: no tab with id ${tabId}`);
    return publicBridgeTab(tab);
  }
  if (method === 'tabs.close') {
    const tabId = Number(params.tabId);
    await chrome.tabs.remove(tabId);
    return { id: tabId, closed: true };
  }
  if (method === 'tabs.activate') {
    const tabId = Number(params.tabId);
    const tab = await chrome.tabs.update(tabId, { active: true });
    return publicBridgeTab(tab);
  }
  if (method === 'tabs.navigate') {
    const tabId = Number(params.tabId);
    const url = safeUrl(params.url);
    if (url === null) throw new Error('bridge: tabs.navigate needs an http(s) url');
    const tab = await chrome.tabs.update(tabId, { url });
    return publicBridgeTab(tab);
  }
  if (method === 'cdp') {
    const tabId = Number(params.tabId);
    if (!Number.isInteger(tabId)) throw new Error('bridge: cdp needs an integer tabId');
    const result = await withDebugger(tabId, { debuggerSession: sessionFor(tabId) }, (target: chrome.debugger.Debuggee) =>
      chrome.debugger.sendCommand(target, String(params.method || ''), params.params ?? {}));
    return result === undefined ? null : result;
  }
  throw new Error(`bridge: unknown method ${method || '(none)'}`);
}

async function execute(command: unknown) {
  if (!isRecord(command)) return { ok: false, error: { code: 'BRIDGE_COMMAND_INVALID', message: 'Command was not an object.' } };
  stats.commands += 1;
  note(`in ${String(command.id)}`);
  try {
    const result = await withHandleTimeout(runCommand(command));
    stats.replies += 1;
    return { ok: true, result };
  } catch (error) {
    stats.lastError = String(error instanceof Error ? error.message : error).slice(0, 300);
    stats.failures += 1;
    note(`fail ${String(command.id)} ${stats.lastError.slice(0, 80)}`);
    return { ok: false, error: { code: 'BRIDGE_COMMAND_FAILED', message: String(error instanceof Error ? error.message : error).slice(0, 300) } };
  }
}

export function ensureBridgeLink() {
  if (running) return;
  running = true;
  startedAt = Date.now();
  trace = [];
  const mine = ++generation;

  discoverBridge().then(async (found) => {
    if (mine !== generation) return;
    if (!found.url) {
      stats.lastError = 'the local bridge could not be found on this machine; retrying later';
      note('no local bridge on any candidate port');
      running = false;
      const retry = setTimeout(() => { ensureBridgeLink(); }, 5000);
      if (isRecord(retry) && typeof retry.unref === 'function') retry.unref();
      return;
    }
    const [mineId, stored] = await Promise.all([
      instanceId().catch(() => ''),
      getConfig().catch(() => null)
    ]);
    if (mine !== generation) return;
    bridgePort = found.port;
    bridgeUrl = found.url;
    note(found.discovered ? `port ${found.port} discovered` : `port ${found.port} configured`);
    const pairing = (await adoptLocalPairing(found.url)) ?? stored;
    if (mine !== generation) return;
    const paired = pairing?.paired === true ? pairing : null;
    client = createSocketClient({
      url: found.url,
      token: paired ? String(paired.deviceToken || '') : '',
      deviceName: paired ? String(paired.deviceName || 'browser') : 'bridge',
      instanceId: mineId,
      extensionVersion: PRODUCT_VERSION,
      execute,
      onState: (event?: unknown) => {
        if (mine !== generation) return;
        const s = isRecord(event) ? event.status : undefined;
        if (s === 'connected') {
          running = true;
          note('ready');
          return;
        }
        if (s === 'connecting' || s === 'unsent' || s === 'skipped') return;
        running = false;
        if (s === 'error' && isRecord(event)) stats.lastError = String(event.message || 'error').slice(0, 300);
      }
    });
    client.start();
    note('socket starting');
  }).catch(() => {
    if (mine !== generation) return;
    stats.lastError = 'the local bridge could not be found on this machine';
    note('no local bridge');
  });
}

export function stopBridgeLink() {
  running = false;
  generation += 1;
  if (client) client.stop();
  client = null;
  for (const session of [...debuggerSessions.values()]) {
    if (session.attached) void releaseDebuggerSession(session, log);
  }
  debuggerSessions.clear();
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm?.name !== BRIDGE_ALARM) return;
  stats.alarms += 1;
  void releaseIdleDebuggerSessions({ maxIdleMs: DEBUGGER_IDLE_MS }).then((released) => {
    if (released) note(`debugger idle-released x${released}`);
  });
  if (!running) ensureBridgeLink();
});

chrome.tabs.onActivated.addListener(() => {
  if (!running) ensureBridgeLink();
});





chrome.tabs.onRemoved.addListener((tabId) => {
  const session = debuggerSessions.get(tabId);
  debuggerSessions.delete(tabId);
  if (session?.attached) void releaseDebuggerSession(session, log);
});

chrome.runtime.onStartup.addListener(() => ensureBridgeLink());
chrome.runtime.onInstalled.addListener(() => ensureBridgeLink());






chrome.alarms.create(BRIDGE_ALARM, { periodInMinutes: 0.5 }).catch(() => {});

ensureBridgeLink();
