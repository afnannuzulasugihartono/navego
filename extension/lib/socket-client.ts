









































import {
  completionFrame,
  handshakeFrame,
  isFatalClose,
  isReady,
  isRunnableCommand,
  normalizeCommand,
  parseFrame,
  pongFrame,
  type SocketCommand
} from './socket-protocol.js';
import { isRecord } from './guards.js';

const BASE_RETRY_MS = 500;
const MAX_RETRY_MS = 30000;
const OFFLINE_RETRY_MS = 5000;
const OFFLINE_ATTEMPTS = 12;





























export interface ConnectionEvent {
  status?: string | undefined;
  message?: string | undefined;
  code?: number | undefined;
  reason?: string | undefined;
  silenceMs?: number | undefined;
  ageMs?: number | undefined;
  id?: string | undefined;
}

export function connectionPatch(event: ConnectionEvent, stamp: string) {
  const status = event?.status;

  if (status === 'connected') {
    return { status: 'ready', lastConnectedAt: stamp, lastError: null };
  }

  if (status === 'error') {
    return { lastError: `Bridge: ${String(event.message || 'bridge error').slice(0, 200)}` };
  }

  if (status === 'rejected') {
    return { status: 'rejected', lastError: 'Bridge refused this device.' };
  }

  if (status === 'recycling') {
    return { status: 'reconnecting', lastError: null };
  }

  const closed = event?.code
    ? `Socket closed ${event.code}${event.reason ? `: ${event.reason}` : ''}.`
    : null;
  const stale = status === 'stale'
    ? `Silent for ${Math.round(Number(event.silenceMs) || 0)}ms; reconnecting.`
    : null;

  if (status === 'connecting') {
    return { status: 'connecting' };
  }

  return {
    status: status === 'stale' ? 'reconnecting' : status,
    lastError: stale || closed
  };
}



















const SILENCE_LIMIT_MS = 60000;
const WATCHDOG_MS = 10000;









const RECYCLE_AGE_MS = 120000;





const DEFAULT_EXECUTE_TIMEOUT_MS = 45000;

export function executeBoundMs() {
  return Number(globalThis.NAVEGO_SOCKET_EXECUTE_TIMEOUT_MS ?? DEFAULT_EXECUTE_TIMEOUT_MS);
}

export async function withExecuteTimeout(run: (command: SocketCommand) => unknown, command: SocketCommand): Promise<unknown> {
  const ms = executeBoundMs();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const bound = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`no answer from the tab within ${ms} ms`)), ms);
  });
  return Promise.race([Promise.resolve(run(command)).finally(() => clearTimeout(timer)), bound]);
}

export interface SocketClientOptions {
  url: string;
  token: string;
  deviceName: string;
  instanceId?: string | undefined;
  extensionVersion?: string | undefined;
  execute: (command: SocketCommand) => Promise<unknown>;
  onState?: ((event: ConnectionEvent) => void) | undefined;
  WebSocketImpl?: typeof WebSocket | undefined;
  now?: (() => number) | undefined;
  setTimer?: ((fn: () => void, ms: number) => void) | undefined;
  isOnline?: (() => boolean) | undefined;
  setWatchTimer?: ((fn: () => void, ms: number) => void) | undefined;
}

export function createSocketClient({
  url,
  token,
  deviceName,
  instanceId = '',
  extensionVersion = '',
  execute,
  onState = () => {},
  WebSocketImpl = globalThis.WebSocket,
  now = () => Date.now(),
  setTimer = (fn: () => void, ms: number) => setTimeout(fn, ms),
  isOnline = () => (globalThis as { navigator?: { onLine?: boolean | undefined } | undefined }).navigator?.onLine !== false,
  setWatchTimer = setTimer
}: SocketClientOptions = {} as SocketClientOptions) {
  let socket: WebSocket | null = null;
  let ready = false;
  let retryMs = BASE_RETRY_MS;
  let generation = 0;
  let closedByUs = false;
  let lastHeardAt = 0;
  let connectedAt = 0;
  const takeQueue: SocketCommand[] = [];
  let draining = false;
  let offlineAttempts = 0;

  const heard = () => {
    lastHeardAt = now();
  };

  const replaceSocket = (event: ConnectionEvent) => {
    generation += 1;
    const dead = socket;
    socket = null;
    ready = false;
    onState(event);
    closeSocket(dead);
    connect();
  };

  const watch = () => {
    if (closedByUs) return;
    if (ready && lastHeardAt && now() - lastHeardAt > SILENCE_LIMIT_MS) {
      replaceSocket({ status: 'stale', silenceMs: now() - lastHeardAt });
    } else if (ready && connectedAt && !draining && takeQueue.length === 0
      && now() - connectedAt > RECYCLE_AGE_MS) {
      replaceSocket({ status: 'recycling', ageMs: now() - connectedAt });
    }
    setWatchTimer(watch, WATCHDOG_MS);
  };

  const frame = (text: string) => {
    if (socket && socket.readyState === 1) socket.send(text);
  };

  const sendFrame = (text: string) => {
    try {
      frame(text);
    } catch { }
  };

  const closeSocket = (target: WebSocket | null) => {
    if (!target) return;
    try {
      if (target.readyState === 1) {
        target.close();
        return;
      }
      if (target.readyState === 0) {
        target.onopen = null;
        target.onmessage = null;
        target.onerror = null;
        target.onclose = null;
      }
    } catch { }
  };

  const scheduleRetry = (gen: number) => {
    if (closedByUs) return;
    const wait = retryMs;
    retryMs = Math.min(retryMs * 2, MAX_RETRY_MS);
    setTimer(() => { if (gen === generation) connect(); }, wait);
  };

  const drain = async () => {
    if (draining) return;
    draining = true;
    try {
      while (takeQueue.length) {
        const command = takeQueue.shift();
        if (!command || typeof command !== 'object') {
          onState({ status: 'skipped', reason: 'queue entry was not a command' });
          continue;
        }
        let outcome: unknown;
        try {
          outcome = await withExecuteTimeout(execute, command);
        } catch (error) {
          outcome = { ok: false, error: { code: 'EXECUTION_ERROR', message: (error instanceof Error ? error.message : String(error)).slice(0, 300) } };
        }
        const outcomeRecord = isRecord(outcome) ? outcome : null;
        try {
          sendFrame(completionFrame(
            command.id,
            outcomeRecord?.ok !== false,
            outcomeRecord?.result ?? outcome,
            outcomeRecord?.error
          ));
        } catch (error) {
          onState({ status: 'unsent', id: command.id, message: String(error instanceof Error ? error.message : String(error)).slice(0, 200) });
        }
      }
    } finally {
      draining = false;
    }
  };

  function connect() {
    if (closedByUs) return;
    const gen = generation;
    if (!isOnline() && offlineAttempts < OFFLINE_ATTEMPTS) {
      offlineAttempts += 1;
      retryMs = BASE_RETRY_MS;
      setTimer(() => { if (gen === generation) connect(); }, OFFLINE_RETRY_MS);
      return;
    }
    offlineAttempts = 0;
    if (socket && (socket.readyState === 0 || socket.readyState === 1)) return;

    onState({ status: 'connecting' });
    let next: WebSocket;
    try {
      next = new WebSocketImpl(url);
    } catch {
      onState({ status: 'unreachable' });
      scheduleRetry(gen);
      return;
    }
    socket = next;

    next.onopen = () => {
      heard();
      connectedAt = now();
      retryMs = BASE_RETRY_MS;
      frame(handshakeFrame(token, deviceName, instanceId, extensionVersion));
    };

    next.onmessage = (event) => {
      heard();
      const parsed = parseFrame(event?.data);
      if (!parsed.ok) return;

      const message = parsed.message;
      if (message.type === 'ping') {
        frame(pongFrame());
        return;
      }

      if (message.type === 'error') {
        onState({ status: 'error', message: String(message.error || 'bridge error').slice(0, 200) });
        return;
      }

      if (isReady(message)) {
        ready = true;
        retryMs = BASE_RETRY_MS;
        onState({ status: 'connected' });
        void drain();
        return;
      }

      if (!isRunnableCommand(message)) return;
      if (!ready) return;

      const command = normalizeCommand(message);
      if (command?.id) takeQueue.push(command);
      void drain();
    };

    next.onclose = (event) => {
      if (gen !== generation) return;
      socket = null;
      ready = false;
      const code = Number(event?.code ?? 0);
      const reason = String(event?.reason || '').slice(0, 200);
      if (isFatalClose(code)) {
        closedByUs = true;
        onState({ status: 'rejected', code, reason });
        return;
      }
      onState({ status: 'reconnecting', code, reason });
      scheduleRetry(gen);
    };

    next.onerror = () => {
      if (gen !== generation) return;
      ready = false;
    };
  }

  function start() {
    closedByUs = false;
    lastHeardAt = 0;
    connect();
    watch();
  }

  function stop() {
    closedByUs = true;
    generation += 1;
    ready = false;
    takeQueue.length = 0;
    closeSocket(socket);
    socket = null;
    onState({ status: 'stopped' });
  }

  return {
    start,
    stop,
    send: (text: string) => {
      if (!ready) return false;
      if (!socket || socket.readyState !== 1) return false;
      frame(text);
      return true;
    },
    isReady: () => ready,
    isOpen: () => Boolean(socket && socket.readyState === 1)
  };
}
