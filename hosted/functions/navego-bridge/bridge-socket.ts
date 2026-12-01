






















const HANDSHAKE_TIMEOUT_MS = 8000;
const VERIFY_TIMEOUT_MS = 30000;






export const MAX_FRAME_BYTES = 4 * 1024 * 1024;





export const MAX_DECOMPRESSED_BYTES = 8 * 1024 * 1024;

const GZIP_FRAME_VERSION = 1;





async function gunzipCapped(bytes: Uint8Array<ArrayBuffer>, maxBytes: number): Promise<string | null> {
  const stream = new DecompressionStream('gzip');
  const writer = stream.writable.getWriter();
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  const pump = (async () => {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return true;
      total += value.length;
      if (total > maxBytes) return false;
      chunks.push(value);
    }
  })();
  pump.catch(() => false);
  await writer.write(bytes);
  await writer.close();
  if (!await pump) return null;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder().decode(out);
}

async function bytesOf(raw: unknown): Promise<Uint8Array<ArrayBuffer> | null> {
  if (raw instanceof Uint8Array) return new Uint8Array(raw);
  if (raw instanceof ArrayBuffer) return new Uint8Array(raw);
  if (typeof Blob !== 'undefined' && raw instanceof Blob) {
    if (raw.size > MAX_FRAME_BYTES + 1) return null;
    return new Uint8Array(await raw.arrayBuffer());
  }
  return null;
}

export interface DeviceMessage { type: string; [key: string]: unknown }

export type DeviceFrame = { ok: true; message: DeviceMessage } | { ok: false; error: string }

export async function parseDeviceFrame(raw: unknown, maxBytes = MAX_FRAME_BYTES, maxDecompressed = MAX_DECOMPRESSED_BYTES): Promise<DeviceFrame> {
  if (typeof raw === 'string') {
    if (raw.length > maxBytes) return { ok: false, error: 'Frame too large.' };
    return parseTextFrame(raw);
  }

  const bytes = await bytesOf(raw);
  if (!bytes) return { ok: false, error: 'Frame must be text or binary.' };
  if (bytes.length > maxBytes + 1) return { ok: false, error: 'Frame too large.' };
  if (bytes.length < 2 || bytes[0] !== GZIP_FRAME_VERSION) {
    return { ok: false, error: 'Unknown binary frame.' };
  }

  let text: string | null = null;
  try {
    text = await gunzipCapped(bytes.slice(1), maxDecompressed);
  } catch {
    return { ok: false, error: 'Frame is not valid gzip.' };
  }
  if (text === null) return { ok: false, error: 'Frame too large.' };
  return parseTextFrame(text);
}

function parseTextFrame(raw: string): DeviceFrame {
  let message: unknown;
  try {
    message = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Frame must be JSON.' };
  }
  if (!message || typeof (message as Record<string, unknown>).type !== 'string') return { ok: false, error: 'Frame needs a type.' };
  return { ok: true, message: message as DeviceMessage };
}
export const KEEPALIVE_MS = 20000;












export function frameForKeepalive(serverTime: unknown): string {
  return JSON.stringify({ type: "ping", serverTime });
}










export function keepaliveDecision(counts: { pings: number; pongs: number }): string {
  if (counts.pings === 0) return "wait";
  if (counts.pings > counts.pongs) return "close";
  return "wait";
}



export function isUpgradeRequest(req: Request): boolean {
  const upgrade = req.headers.get("upgrade");
  return Boolean(upgrade && upgrade.toLowerCase() === "websocket");
}




export interface HandshakeIdentity { token: string; deviceName: string; instanceId?: string }

export function handshakePayload(message: unknown): HandshakeIdentity | null {
  if (!message || typeof message !== "object") return null;
  const m = message as Record<string, unknown>;
  const token = typeof m.token === "string" ? m.token.trim() : "";
  const deviceName = typeof m.deviceName === "string" ? m.deviceName.trim() : "";
  if (!token || !deviceName) return null;
  const instanceId = typeof m.instanceId === "string" ? m.instanceId.trim().slice(0, 64) : "";
  return instanceId ? { token, deviceName, instanceId } : { token, deviceName };
}

export function frameForCommand(command: Record<string, unknown>, serverTime: string): string {
  return JSON.stringify({
    type: "command",
    command: {
      id: command.id,
      method: command.method,
      params: command.params ?? {},
      timeoutMs: command.timeoutMs ?? 30000
    },
    serverTime
  });
}













declare const Deno: {
  upgradeWebSocket(request: Request, options?: { idleTimeout?: number }): { socket: WebSocket; response: Response };
};

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void } | undefined;

type SocketLog = {
  info?: (code: string, message: unknown) => void;
  warn?: (code: string, message: unknown) => void;
  error?: (code: string, message: unknown) => void;
} | null | undefined;

interface ServeDeviceSocketDeps {
  verifyDevice: (identity: HandshakeIdentity) => Promise<{ ok: boolean; message?: unknown } | null | undefined>;
  complete: (args: HandshakeIdentity & Record<string, unknown>) => Promise<unknown>;
  subscribe: (identity: HandshakeIdentity, send: (command: Record<string, unknown>) => void) => () => void;
  log?: SocketLog;
  handshakeTimeoutMs?: number;
  verifyTimeoutMs?: number;
}

export function serveDeviceSocket(req: Request, { verifyDevice, complete, subscribe, log, handshakeTimeoutMs = HANDSHAKE_TIMEOUT_MS, verifyTimeoutMs = VERIFY_TIMEOUT_MS }: ServeDeviceSocketDeps): { upgraded: boolean; response: Response | null; socket?: WebSocket } {
  const upgrade = isUpgradeRequest(req);
  if (!upgrade) return { upgraded: false, response: null };

  const { socket, response } = Deno.upgradeWebSocket(req, { idleTimeout: 0 });

  const state: { ready: boolean; identity: HandshakeIdentity | null } = { ready: false, identity: null };
  const counts = { pings: 0, pongs: 0 };
  let unsubscribe: (() => void) | null = null;

  let resolveClosed: (() => void) | null = null;
  if (typeof EdgeRuntime !== "undefined" && typeof EdgeRuntime.waitUntil === "function") {
    const closed = new Promise<void>((resolve) => { resolveClosed = resolve; });
    EdgeRuntime.waitUntil(closed);
  }
  let handshakeTimer: ReturnType<typeof setTimeout> | null = null;
  let keepaliveTimer: ReturnType<typeof setInterval> | null = null;

  const disarmHandshake = () => {
    if (handshakeTimer) clearTimeout(handshakeTimer);
    handshakeTimer = null;
  };

  const timeOutHandshake = () => {
    if (!state.ready) {
      socket.send(JSON.stringify({ type: "error", error: "Handshake timeout." }));
      socket.close(4002, "handshake timeout");
    }
  };

  const teardown = () => {
    disarmHandshake();
    if (keepaliveTimer) clearInterval(keepaliveTimer);
    keepaliveTimer = null;
    if (unsubscribe) {
      try { unsubscribe(); } catch { }
      unsubscribe = null;
    }
    if (resolveClosed) {
      const done = resolveClosed;
      resolveClosed = null;
      done();
    }
  };

  const sendCommand = (command: Record<string, unknown>) => {
    if (!state.ready || socket.readyState !== WebSocket.OPEN) return;
    socket.send(frameForCommand(command, new Date().toISOString()));
  };

  const dispatch = async (message: DeviceMessage) => {
    if (message.type === "pong") {
      counts.pongs += 1;
      return;
    }

    if (message.type === "hello") {
      disarmHandshake();
      const identity = handshakePayload(message);
      if (!identity) {
        socket.send(JSON.stringify({ type: "error", error: "Handshake needs token and deviceName." }));
        socket.close(4001, "unauthorized");
        return;
      }
      handshakeTimer = setTimeout(timeOutHandshake, verifyTimeoutMs);
      const verified = await verifyDevice(identity);
      if (!verified?.ok) {
        disarmHandshake();
        socket.send(JSON.stringify({ type: "error", error: String(verified?.message || "Unauthorized device.").slice(0, 300) }));
        socket.close(4001, "unauthorized");
        return;
      }
      disarmHandshake();
      state.ready = true;
      state.identity = identity;
      socket.send(JSON.stringify({ type: "ready", serverTime: new Date().toISOString() }));
      log?.info?.("bridge socket ready", identity.deviceName);

      unsubscribe = subscribe(identity, sendCommand);

      keepaliveTimer = setInterval(() => {
        if (socket.readyState !== WebSocket.OPEN) return;
        if (keepaliveDecision(counts) === "close") {
          log?.warn?.("device stopped answering keepalives", identity.deviceName);
          teardown();
          socket.close(4003, "keepalive unanswered");
          return;
        }
        counts.pings += 1;
        try {
          socket.send(frameForKeepalive(new Date().toISOString()));
        } catch {
          teardown();
          return;
        }
      }, KEEPALIVE_MS);

      return;
    }

    if (message.type === "complete") {
      const identity = state.identity;
      if (!state.ready || !identity) {
        socket.send(JSON.stringify({ type: "error", error: "Handshake first." }));
        return;
      }
      const result = await complete({ ...identity, ...message });
      socket.send(JSON.stringify({ type: "ack", commandId: message.commandId ?? null, result }));
    }
  };

  socket.onopen = () => {
    handshakeTimer = setTimeout(timeOutHandshake, handshakeTimeoutMs);
  };

  socket.onmessage = async (event: MessageEvent) => {
    const parsed = await parseDeviceFrame(event.data);
    if (!parsed.ok) {
      socket.send(JSON.stringify({ type: "error", error: parsed.error }));
      return;
    }
    try {
      await dispatch(parsed.message);
    } catch (error) {
      const why = error instanceof Error ? error.message : String(error);
      log?.error?.("bridge socket dispatch failed", why);
      socket.send(JSON.stringify({ type: "error", error: "Dispatch failed." }));
    }
  };

  socket.onclose = () => {
    teardown();
  };
  socket.onerror = () => {
    teardown();
  };

  return { upgraded: true, response, socket };
}
