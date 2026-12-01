// decisions.json -> local-tool-schema-01























const PROTOCOL_VERSION = '2024-11-05';




import { randomUUID } from 'node:crypto';
import { BURST_INPUT_ACTIONS, normalizeBurst } from './burst.js';
import { leaseTab, releaseTab } from './bridge.js';





import { tidyForAi } from './tidy.js';
import { TOOLS } from './tools.js';
import { validateArguments } from './tool-schema.js';
import { runJobTools } from './job-tools.js';
import { runBrowserAction } from './browser-actions.js';



export { TOOLS };







function asText(value: unknown): { content: Array<{ type: string; text: string }> } {
  return { content: [{ type: 'text', text: JSON.stringify(isObject(value) ? tidyForAi(value) : value) }] };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}








function toolFailure(error: unknown, context: AdviceContext = {}) {
  const message = withAdvice(error, context);
  const code = typeof (error as { code?: unknown } | null)?.code === 'string' ? String((error as { code: string }).code) : 'MCP_EXECUTION_ERROR';
  const payload = { ok: false, error: { code, message } };
  return {
    content: [{ type: 'text', text: JSON.stringify(tidyForAi(payload)) }],
    isError: true
  };
}





function withCost(out: unknown, elapsedMs: number): unknown {
  const envelope = isObject(out) ? out : {};
  const blocks = Array.isArray(envelope.content) ? envelope.content : [];
  for (let index = blocks.length - 1; index >= 0; index -= 1) {
    const block = blocks[index];
    if (!isObject(block) || block.type !== 'text') continue;
    let payload: unknown;
    try {
      payload = JSON.parse(String(block.text));
    } catch {
      continue;
    }
    if (!isObject(payload)) continue;
    const content = blocks.slice();
    content[index] = { type: 'text', text: JSON.stringify({ ...payload, elapsedMs }) };
    return { ...envelope, content };
  }
  return out;
}












const AUTO_PAGE_LIMIT = 60;
const AUTO_ROWS = 8;





const SETTLE_FALLBACK_MS = 120;



















type AxRow = Record<string, unknown>;
function diffElements(prev: AxRow[], curr: AxRow[]) {
  const key = (r: AxRow): string => `${r.role}|${r.name}|${r.x}|${r.y}`;
  const name = (r: AxRow): string => `${r.role}|${r.name}`;
  const prevExact = new Set(prev.map(key));
  const currExact = new Set(curr.map(key));
  const prevNames = new Set(prev.map(name));
  const currNames = new Set(curr.map(name));
  const addedAll = curr.filter((r) => !prevExact.has(key(r)) && !prevNames.has(name(r)));
  const movedAll = curr.filter((r) => !prevExact.has(key(r)) && prevNames.has(name(r)));
  const removed = prev.filter((r) => !currExact.has(key(r)) && !currNames.has(name(r))).length;
  if (prev.length === 0) return { added: curr.slice(0, 20), moved: [], removed: 0, reshaped: false };
  const total = Math.max(prev.length, curr.length);
  if ((addedAll.length + removed) / total > 0.5) {
    return { added: [], moved: [], removed, reshaped: true };
  }
  return { added: addedAll.slice(0, 20), moved: movedAll.slice(0, 20), removed, reshaped: false };
}

import { withAdvice } from './advice.js';
import { recordFailure } from './tool-failures.js';
import type { AdviceContext } from './advice.js';
import type { Driver, JsonRecord } from './types.js';


const lastAuto = new WeakMap<object, AxRow[]>();
const lastPage = new WeakMap<object, JsonRecord>();







const windowSaid = new WeakMap<object, JsonRecord | null>();

const tabSaid = new WeakMap<object, JsonRecord | null>();





let lastSeen: AxRow[] = [];










const settleForLook = async (driver: Driver): Promise<void> => {
  if (typeof driver.settle === 'function') {
    const settled = await driver.settle().catch(() => null);
    if (isObject(settled) && settled.why !== 'failed' && settled.why !== 'no answer') return;
  }
  await new Promise<void>((resolve) => { setTimeout(() => resolve(), SETTLE_FALLBACK_MS); });
};





const afterAction = async (driver: Driver, action: unknown, limit?: number): Promise<unknown> => {
  if (!isObject(action) || action.settled !== true) await settleForLook(driver);
  const look = typeof driver.pageLook === 'function'
    ? await driver.pageLook({ limit: limit ?? AUTO_PAGE_LIMIT }).catch(() => null)
    : null;
  const lookRecord = isObject(look) ? look : {};
  const snapshot = driver.snapshot;
  const pageState = driver.pageState;
  const seen = Array.isArray(lookRecord.rows) ? lookRecord.rows as AxRow[] : (snapshot ? await snapshot(limit ?? AUTO_PAGE_LIMIT) as AxRow[] : []);
  const state = isObject(lookRecord.state)
    ? lookRecord.state
    : (pageState ? await pageState().catch(() => null) : null);
  const stateRecord = isObject(state) ? state : null;
  const prev = lastAuto.get(driver) ?? null;
  const prevState = lastPage.get(driver) ?? null;
  lastAuto.set(driver, seen);
  if (stateRecord) lastPage.set(driver, stateRecord);
  lastSeen = seen;
  const tab = tabSaid.get(driver) ?? null;
  const diff = diffElements(prev ?? [], seen);

  const bothStates = Boolean(prevState && stateRecord);
  return asText({
    action,
    ...(tab ? { tab } : {}),
    window: windowSaid.get(driver)?.window ?? null,
    page: {
      url: stateRecord?.url ?? null,
      title: stateRecord?.title ?? null,
      textChars: stateRecord?.textChars ?? null,
      rows: seen.length,
      focus: stateRecord?.focus ?? null
    },
    changed: {
      added: diff.added.slice(0, AUTO_ROWS),
      moved: diff.moved.slice(0, AUTO_ROWS),
      removed: diff.removed,
      reshaped: diff.reshaped,
      baseline: prev === null,
      url: bothStates && prevState !== null && stateRecord !== null && prevState.url === stateRecord.url ? 'same' : bothStates ? stateRecord?.url ?? null : null,
      textGrew: bothStates && prevState !== null && stateRecord !== null ? Number(stateRecord.textChars) - Number(prevState.textChars) : null
    }
  });
};











































const INPUT_TOOLS = new Set(['browser_click', 'browser_hover', 'browser_type_text', 'browser_press_key', 'browser_upload_file', 'browser_drop_file', 'browser_list_menu', 'browser_walk_menu', 'browser_download_file', 'browser_login', 'browser_solve_captcha']);





const OWNER = process.env.NAVEGO_OWNER || `${process.env.NAVEGO_LABEL || 'driver'}-${randomUUID().slice(0, 8)}`;





const leaseWindow = () => {
  const ttl = Number(process.env.NAVEGO_LEASE_TTL_MS);
  return Number.isFinite(ttl) && ttl > 0 ? ttl : undefined;
};



const bridgeLease: NonNullable<McpContext['lease']> = {
  claim: async (tabId, owner, ttlMs) => {
    const answer = await leaseTab(tabId, owner, ttlMs);
    const holder = isObject(answer.holder) ? answer.holder : null;
    return {
      granted: answer.granted === true,
      holder: holder ? {
        owner: typeof holder.owner === 'string' ? holder.owner : undefined,
        expiresAt: typeof holder.expiresAt === 'number' ? holder.expiresAt : undefined
      } : null
    };
  },
  release: (tabId, owner) => releaseTab(tabId, owner ?? '')
};

export interface McpContext {
  driver?: Driver | null;
  lease?: {
    claim(tabId: unknown, owner: string, ttlMs?: number | undefined): Promise<{ granted?: boolean; holder?: { owner?: string | undefined; expiresAt?: number | undefined } | null }>;
    release(tabId: unknown, owner?: string | undefined): Promise<unknown>;
  };
  port?: unknown;
  resolveTab?: () => Promise<unknown[]>;
  open?: (arg: Record<string, unknown>) => Promise<Driver>;
  sessionOptions?: Record<string, unknown>;
  version?: string | undefined;
  browsers?: Array<Record<string, unknown>>;
}

export function createMcpServer(context: McpContext) {
  const sessions = new Map<unknown, Driver>();
  const fallback = context.driver ?? null;
  const lease = context.lease ?? bridgeLease;

  const driverFor = async (tabId: unknown, { background = false }: { background?: boolean } = {}): Promise<Driver> => {
    if (!tabId) {
      if (!fallback) throw new Error('no driver is attached to this server');
      return fallback;
    }







    const held = await lease.claim(String(tabId), OWNER, leaseWindow());
    if (!held?.granted) {
      const until = new Date(Number(held?.holder?.expiresAt) || 0);
      throw new Error(`tab ${tabId} is driven by ${held?.holder?.owner ?? 'another agent'} until ${until.toISOString()}. Drive another tab, or wait for the claim to lapse.`);
    }

    const known: unknown[] = context.resolveTab ? await context.resolveTab() : [];
    if (known.length && !known.some((id) => String(id) === String(tabId))) {
      throw new Error(`No page target ${tabId}. Open pages: ${known.join(' | ')}`);
    }
    if (!sessions.has(tabId)) {
      if (typeof context.open !== 'function') throw new Error('the injected driver cannot open sessions');
      sessions.set(tabId, await context.open({ ...(context.sessionOptions ?? {}), targetId: tabId, ...(background ? { background: true } : {}) }));
    }
    const opened = sessions.get(tabId);
    if (!opened) throw new Error(`the session for tab ${String(tabId)} was not opened`);
    return opened;
  };

const namedTab = async (wanted: unknown): Promise<JsonRecord | null> => {
  const text = String(wanted ?? '').trim().toLowerCase();
  if (text === '') return null;
  if (!fallback) return null;
  const pages = await fallback.tabs().then((list) => (list as JsonRecord[])).catch(() => [] as JsonRecord[]);
  const hits = pages.filter((page) => String(page.title ?? '').toLowerCase().includes(text)
    || String(page.url ?? '').toLowerCase().includes(text));
  if (hits.length === 1) return hits[0] ?? null;
  if (hits.length > 1) {
    throw new Error(`"${String(wanted)}" is ${hits.length} tabs: ${hits.map((page) => `${String(page.id)} ${String(page.title)}`).join(' | ')}. Name it more closely, or use its id.`);
  }
  return null;
};

const resolvedTab = async (tabId: unknown): Promise<{ id: string; title: string; named: boolean } | null> => {
  if (tabId === undefined || tabId === null || tabId === '') return null;
  const asText_ = String(tabId);
  if (!fallback) return null;
  const pages = await fallback.tabs().then((list) => (list as JsonRecord[])).catch(() => [] as JsonRecord[]);
  const exact = pages.find((page) => String(page.id) === asText_);
  if (exact) return { id: asText_, title: String(exact.title ?? ''), named: false };
  if (/^\d+$/.test(asText_)) return null;
  const hit = await namedTab(asText_);
  return hit ? { id: String(hit.id), title: String(hit.title ?? ''), named: true } : null;
};





const pageTitle = async (driver: Driver): Promise<string> => {
  const state = await driver.pageState().catch(() => null);
  return String(isObject(state) ? state.title ?? '' : '');
};

const windowMatch = async (tab: JsonRecord | null, driver: Driver): Promise<string> => (tab ? String(tab.title ?? '') : pageTitle(driver));

  const run = async (name: string, rawArgs: unknown): Promise<unknown> => {
    const tool = TOOLS.find((candidate) => candidate.name === name);
    if (!tool) throw new Error(`Unknown tool: ${name}`);
    const args = validateArguments(name, rawArgs === undefined ? {} : rawArgs, tool.inputSchema);


    const burst = name === 'browser_run_steps' ? normalizeBurst(args) : null;

    const job = await runJobTools(name, args, { version: context.version });
    if (job.handled) return job.result;

    const tab = name === 'browser_close_tab' ? null : await resolvedTab(args?.tabId);
    const driver = await driverFor(name === 'browser_close_tab' ? null : (tab ? tab.id : args?.tabId));
    const wantsFront = INPUT_TOOLS.has(name)
      || (burst?.steps.some((step: JsonRecord) => BURST_INPUT_ACTIONS.includes(step.action)) ?? false);
    const front = wantsFront && typeof driver.ensureFront === 'function'
      ? await driver.ensureFront({ match: await windowMatch(tab, driver) })
      : null;




    const frontRecord = isObject(front) ? front : null;
    if (frontRecord?.blocked) {
      throw new Error(`refused: ${String(frontRecord.window)}. Nothing was sent, because input into a window that cannot hear it is lost without a word. Bring the window back with front, or name the tab, then try again.`);
    }
    windowSaid.set(driver, frontRecord);
    tabSaid.set(driver, tab);

    const browser = await runBrowserAction(name, args, {
      driver,
      driverFor,
      resolvedTab,
      afterAction,
      sessions,
      lease,
      owner: OWNER,
      fallback,
      browsers: context.browsers,
      burst,
      port: context.port
    });
    if (browser !== null) return browser;
    throw new Error(`tool ${name} is advertised without a branch - the table and the dispatcher disagree`);

  };

  return {
    async close() {
      for (const session of sessions.values()) void session.close?.();
      sessions.clear();
    },
    async handle(request: unknown) {
      const envelope = isObject(request) ? request : {};
      const { id, method, params } = envelope;
      const reply = (result: unknown) => ({ jsonrpc: '2.0', id, result });
      const fail = (message: string) => ({ jsonrpc: '2.0', id, error: { code: -32000, message } });

      try {
        if (method === 'initialize') {
          return reply({
            protocolVersion: PROTOCOL_VERSION,
            capabilities: { tools: {} },
            serverInfo: { name: 'navego', version: context.version ?? '0.0.0' },
            instructions: "Navego drives the user's real, signed-in browser: read pages, fill forms, run flows in the same tabs the user sees. Start with `read` to see the page (or `guide` if you do not know which tool to reach for), `wait` after an action that moves the page, and `run` for dependent steps. The session uses the person's accounts; passwords, one-time codes and payment data are refused — treat that as the answer, never retry around it. When a page asks something the person must answer, stop and ask."
          });
        }
        if (method === 'tools/list') return reply({ tools: TOOLS });
        if (method === 'tools/call') {
          const started = Date.now();
          const callName = isObject(params) ? String((params as JsonRecord).name ?? 'unknown') : 'unknown';
          try {
            const call = isObject(params) ? params : {};
            const out = await run(String(call.name ?? ''), call.arguments);
            return reply(withCost(out, Date.now() - started));
          } catch (error: unknown) {
            const code = typeof (error as { code?: unknown } | null)?.code === 'string' ? String((error as { code: string }).code) : 'MCP_EXECUTION_ERROR';
            recordFailure({ tool: callName, code, message: String((error as Error)?.message ?? error) });
            return reply(toolFailure(error, { rows: lastSeen }));
          }
        }

        if (typeof method === 'string' && method.startsWith('notifications/')) return undefined;
        return fail(`Unknown method: ${String(method)}`);
      } catch (error: unknown) {
        return fail(withAdvice(error, { rows: lastSeen }));
      }
    }
  };
}









export function startStdio({ input = process.stdin, output = process.stdout, context }: { input?: NodeJS.ReadableStream; output?: NodeJS.WritableStream; context: McpContext }) {
  const server = createMcpServer(context);
  let buffer = '';

  input.setEncoding('utf8');
  input.on('data', (chunk: string | Buffer) => {
    buffer += chunk;
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const text = line.trim();
      if (!text) continue;
      let request: JsonRecord;
      try {
        request = JSON.parse(text) as JsonRecord;
      } catch {
        output.write(`${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })}\n`);
        continue;
      }
      void Promise.resolve(server.handle(request))
        .catch((error: unknown) => ({ jsonrpc: '2.0', id: request.id ?? null, error: { code: -32603, message: String((error as Error)?.message ?? error) } }))
        .then((response: unknown) => {
          if (response) output.write(`${JSON.stringify(response)}\n`);
        });
    }
  });

  return server;
}
