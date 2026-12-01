

















interface DebuggerSession {
  tabId: number;
  attached: boolean;
  lastUsedAt?: number | undefined;
}

type DebuggerLog = { debug?: ((code: string, message: string) => void) | undefined } | undefined;

const sessions = new Map<number, DebuggerSession>();

export function getDebuggerSessions() {
  return sessions;
}

export function registerDebuggerSession(session?: DebuggerSession | null | undefined) {
  if (!session || typeof session.tabId !== 'number') return;
  sessions.set(session.tabId, session);
}

export async function releaseDebuggerSession(session?: DebuggerSession | null | undefined, log?: DebuggerLog) {
  if (!session || !session.attached) return;
  session.attached = false;
  sessions.delete(session.tabId);
  try {
    await chrome.debugger.detach({ tabId: session.tabId });
  } catch (error) {
    const record = typeof error === 'object' && error !== null ? error as { message?: unknown } : null;
    const message = record && 'message' in record ? String(record.message) : String(error);
    if (log && typeof log.debug === 'function') log.debug('DEBUGGER_DETACH_FAILED', message);
  }
}

export function handleDebuggerDetach(source?: { tabId?: unknown } | undefined) {
  const tabId = source?.tabId;
  if (typeof tabId !== 'number') return;
  const session = sessions.get(tabId);
  if (session) session.attached = false;
  sessions.delete(tabId);
}

export function touchDebuggerSession(session?: DebuggerSession | null | undefined, now = Date.now()) {
  if (!session || typeof session.tabId !== 'number') return;
  session.lastUsedAt = now;
}

export async function releaseIdleDebuggerSessions({ maxIdleMs = 60000, now = Date.now(), log }: { maxIdleMs?: number | undefined; now?: number | undefined; log?: DebuggerLog } = {}) {
  let released = 0;
  for (const session of [...sessions.values()]) {
    if (!session?.attached) continue;
    if (now - (session.lastUsedAt ?? 0) < maxIdleMs) continue;
    await releaseDebuggerSession(session, log);
    released += 1;
  }
  return released;
}
