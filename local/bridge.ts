import { createBridgeServer } from './bridge-ws.js';
import { resolveBridgeToken } from './bridge-token.js';
import type { BridgeTransport } from './bridge-ws.js';

const DEFAULT_BRIDGE_PORT = 9451;
const PROOF_TIMEOUT_MS = 2000;
const REPLY_TIMEOUT_MS = 10000;
const ALLOWANCE_RETRIES = 2;
const ALLOWANCE_RECONNECT_MS = 10000;
const ALLOWANCE_POLL_MS = 50;




export const LINK_ERROR = 'bridge: extension is not connected (start the local driver, then reload the extension)';

export function bridgePort() {
  return Number(process.env.NAVEGO_BRIDGE_PORT || DEFAULT_BRIDGE_PORT);
}

let server: BridgeTransport | null = null;
let lastProofAt = 0;






function trustedRecently(): boolean {
  const trustMs = Math.max(0, Number(process.env.NAVEGO_BRIDGE_TRUST_MS || 0));
  return trustMs > 0 && Date.now() - lastProofAt < trustMs;
}






function adoptedBridge(port: number): BridgeTransport & { adopted: true; probe: () => Promise<boolean>; linked: () => boolean } {
  let linked = false;
  let meterRefusal: string | null = null;
  const call = async (method: string, params: Record<string, unknown> = {}, { timeoutMs = 60000 }: { timeoutMs?: number } = {}): Promise<unknown> => {
    let body: Record<string, unknown> = {};
    try {
      const response = await fetch(`http://127.0.0.1:${port}/command`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-opera-bridge-token': resolveBridgeToken() },
        body: JSON.stringify({ method, params, timeoutMs }),
        signal: AbortSignal.timeout(timeoutMs + 2000)
      });
      if (!response.ok) throw new Error(`the bridge answered ${response.status}`);
      body = await response.json() as Record<string, unknown>;
    } catch (error: unknown) {
      linked = false;
      throw new Error(`bridge: the driver holding port ${port} is gone (${String((error as Error)?.message ?? error)})`);
    }
    linked = true;
    return body;
  };
  const probe = async (): Promise<boolean> => {
    let body: Record<string, unknown> | null = null;
    try {
      const response = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(2000), headers: { 'x-opera-bridge-token': resolveBridgeToken() } });
      body = await response.json() as Record<string, unknown>;
    } catch {
      body = null;
    }
    if (!body || body.ok !== true) {
      throw new Error(`bridge: port ${port} is held by another process that is not a bridge`);
    }
    linked = body.linked === true;
    meterRefusal = typeof body.meterRefusal === 'string' ? body.meterRefusal : null;
    return linked;
  };
  return {
    adopted: true as const,
    address: () => ({ port, host: '127.0.0.1' }),
    listen: async () => ({ port, host: '127.0.0.1' }),
    close: async (): Promise<void> => { server = null; },
    probe,
    linked: () => linked,
    send: (method: string, params?: Record<string, unknown>, options?: { timeoutMs?: number }) => call(method, params ?? {}, options),
    on: (): void => {},
    state: () => ({ linked, deviceId: null, queued: null, waiting: null, lastHeardMsAgo: null, meterRefusal })
  };
}

async function ensureServer(): Promise<BridgeTransport> {
  if (!server) {
    const fresh = createBridgeServer({ port: bridgePort() });
    try {
      await fresh.listen();
      server = fresh;
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException | null)?.code !== 'EADDRINUSE') throw error;
      const adopted = adoptedBridge(bridgePort());
      await adopted.probe();
      server = adopted;
    }
  }
  return server;
}

function label(method: unknown): string {
  return String(method || 'command');
}

async function prove(srv: BridgeTransport): Promise<boolean> {
  const pong = (await srv.send('ping', {}, { timeoutMs: PROOF_TIMEOUT_MS }).catch(() => null)) as { ok?: boolean; result?: Record<string, unknown> } | null;
  if (pong && typeof pong === 'object' && pong.ok === true && (pong.result as Record<string, unknown>)?.pong === true) {
    lastProofAt = Date.now();
    return true;
  }
  return false;
}











function meterRefusalOf(srv: BridgeTransport | null): string | null {
  try {
    const refusal = srv?.state?.().meterRefusal;
    return typeof refusal === 'string' && refusal ? refusal : null;
  } catch {
    return null;
  }
}





const planLimitReached = (answer: Record<string, unknown>): boolean => {
  const failure = answer.error;
  return typeof failure === 'object' && failure !== null && (failure as { code?: unknown }).code === 'PLAN_LIMIT_REACHED';
};

async function waitForFreshLink(srv: BridgeTransport, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if (srv.adopted) {
      if (await (srv.probe ?? (async () => false))().catch(() => false)) return true;
    } else if (srv.linked()) {
      const devices = srv.state().devices;
      if (!Array.isArray(devices) || devices.length > 0) return true;
    }
    if (Date.now() >= deadline) return false;
    await new Promise((resolve) => setTimeout(resolve, ALLOWANCE_POLL_MS));
  }
}

async function attempt(method: string, params: Record<string, unknown>, timeoutMs: number, takeover = true, retriesLeft = ALLOWANCE_RETRIES): Promise<Record<string, unknown>> {
  let mayTakeover = takeover;
  let retries = retriesLeft;
  for (;;) {
    const srv = await ensureServer();
    if (!srv.linked?.()) {
      const alive = srv.adopted ? await (srv.probe ?? (async () => false))().catch(() => false) : false;
      const refusal = meterRefusalOf(srv);
      if (!alive) throw new Error(refusal ? `bridge: the meter refused this device (${refusal})` : LINK_ERROR);
    }
    if (!trustedRecently() && !(await prove(srv))) {
      throw new Error(`bridge: no answer for the liveness proof in ${PROOF_TIMEOUT_MS} ms`);
    }
    let answer: Record<string, unknown>;
    try {
      answer = (await srv.send(method, params, { timeoutMs })) as Record<string, unknown>;
    } catch (error: unknown) {
      if (!srv.adopted || !mayTakeover) throw error;
      server = null;
      mayTakeover = false;
      continue;
    }
    if (!answer.ok) {
      if (planLimitReached(answer) && retries > 0) {
        retries -= 1;
        if (await waitForFreshLink(srv, ALLOWANCE_RECONNECT_MS)) continue;
      }
      const unavailable = answer as { error?: { message?: unknown } };
      throw new Error(String(unavailable.error?.message ?? `${label(method)} failed`));
    }
    return (answer.result ?? {}) as Record<string, unknown>;
  }
}

function request(method: string, params: Record<string, unknown>, { timeoutMs = REPLY_TIMEOUT_MS }: { timeoutMs?: number | undefined } = {}) {
  return attempt(method, params, timeoutMs);
}

export async function bridgeAddress(): Promise<{ port: number; url: string }> {
  const srv = await ensureServer();
  const address = srv.address();
  if (!address) throw new Error('bridge: the driver is not bound to any port');
  const { port } = address;
  return { port, url: `ws://127.0.0.1:${port}` };
}

export async function waitForBridgeLink({ timeoutMs = 15000 }: { timeoutMs?: number } = {}): Promise<boolean> {
  const srv = await ensureServer();
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (srv.linked()) return true;
    await new Promise<void>((resolve) => { setTimeout(resolve, 50); });
  }
  return srv.linked();
}














export async function bridgeReachable(): Promise<boolean> {
  const srv = await ensureServer();
  if (srv.adopted) return (srv.probe ?? (async () => false))().catch(() => false);
  return srv.linked();
}

export async function closeBridge(): Promise<boolean> {
  if (!server) return false;
  const srv = server;
  server = null;
  await srv.close();
  return true;
}

export async function listBridgeTargets({ timeoutMs }: { timeoutMs?: number | undefined } = {}): Promise<Array<Record<string, unknown>>> {
  const tabs = await request('tabs.list', {}, { timeoutMs });
  return Array.isArray(tabs) ? tabs as Array<Record<string, unknown>> : [];
}

export async function openBridgeTarget(url: string, { active = false }: { active?: boolean } = {}): Promise<{ id: unknown; url: string; title: string }> {
  const tab = await request('tabs.open', { url, active });
  return { id: tab.id, url: String(tab.url ?? ''), title: String(tab.title ?? '') } as { id: unknown; url: string; title: string };
}








async function ensureLiveServer(): Promise<BridgeTransport> {
  const first = await ensureServer();
  if (!first.adopted) return first;
  const alive = await (first.probe ?? (async () => false))().catch(() => false);
  if (alive) return first;
  server = null;
  return ensureServer();
}

const PREFER_TIMEOUT_MS = 2000;

export async function preferBridgeDevice(target: unknown): Promise<Record<string, unknown>> {
  const srv = await ensureLiveServer();
  const address = srv.address();
  if (!address) throw new Error('bridge: the driver is not bound to any port');
  const wanted = String(target ?? '').trim();
  let payload: Record<string, unknown>;
  if (wanted === '' || /^(any|first|none|clear)$/i.test(wanted)) payload = { slot: null };
  else if (/^\d+$/.test(wanted)) payload = { slot: Number(wanted) };
  else payload = { deviceName: wanted };
  const response = await fetch(`http://127.0.0.1:${address.port}/prefer`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-opera-bridge-token': resolveBridgeToken() },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(PREFER_TIMEOUT_MS)
  });
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (!response.ok || !body) throw new Error(`the bridge preference door answered ${response.status}`);
  if (body.ok !== true) {
    const message = body.error && typeof body.error === 'object' && typeof (body.error as { message?: unknown }).message === 'string' ? String((body.error as { message: string }).message) : 'the preference was refused';
    throw new Error(`bridge: ${message}`);
  }
  return body;
}

export async function closeBridgeTarget(targetId: unknown): Promise<unknown> {
  return request('tabs.close', { tabId: Number(targetId) });
}





export async function leaseTab(tabId: unknown, owner: string, ttlMs?: number): Promise<Record<string, unknown>> {
  return leaseAsk('claim', tabId, owner, ttlMs);
}

export async function releaseTab(tabId: unknown, owner: string): Promise<Record<string, unknown>> {
  return leaseAsk('release', tabId, owner);
}

async function leaseAsk(action: string, tabId: unknown, owner: string, ttlMs?: number): Promise<Record<string, unknown>> {
  const srv = await ensureServer();
  const address = srv.address();
  if (!address) throw new Error('bridge: the driver is not bound to any port');
  const { port } = address;
  const response = await fetch(`http://127.0.0.1:${String(port)}/lease`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-opera-bridge-token': resolveBridgeToken() },
    body: JSON.stringify({ action, tabId: String(tabId), owner, ...(ttlMs ? { ttlMs } : {}) }),
    signal: AbortSignal.timeout(REPLY_TIMEOUT_MS)
  }).catch(() => null);
  if (!response) throw new Error('bridge: the lease door did not answer');
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  const message = body && typeof body === 'object' && typeof (body as { error?: { message?: unknown } }).error?.message === 'string' ? String((body as { error: { message: unknown } }).error.message) : 'the lease door refused';
  if (!body || body.ok !== true) throw new Error(`bridge: ${message}`);
  return body;
}





export function connectBridgeTarget(targetId: unknown) {
  const tab = Number(targetId);
  let onFrame: ((frame: { id: unknown; result?: unknown; error?: { message: string } }) => void) | null = null;
  return {
    send(raw: unknown) {
      let frame: { id?: unknown; method?: string; params?: Record<string, unknown> };
      try {
        frame = JSON.parse(String(raw));
      } catch {
        throw new Error('bridge: transport takes JSON CDP frames');
      }
      request('cdp', { tabId: tab, method: frame.method, params: frame.params ?? {} }).then(
        (result) => onFrame?.({ id: frame.id, result: result ?? null }),
        (error: unknown) => onFrame?.({ id: frame.id, error: { message: String((error as Error)?.message ?? error) } })
      );
    },
    onMessage(fn: (frame: { id: unknown; result?: unknown; error?: { message: string } }) => void) {
      onFrame = fn;
    },
    close() {
      onFrame = null;
    }
  };
}
