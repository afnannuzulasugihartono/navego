
















const DEFAULT_TTL_MS = 60000;

export interface LeaseOptions {
  ttlMs?: number;
  now?: () => number;
}

export interface LeaseEntry {
  owner: string;
  ttlMs: number;
  renewedAt: number;
}

export interface LeaseHolder {
  owner: string;
  expiresAt: number;
}

export interface LeaseClaimResult {
  granted: boolean;
  holder: LeaseHolder | null;
}

export interface LeaseTable {
  claim(tabId: unknown, owner: string, ttl?: number): LeaseClaimResult;
  release(tabId: unknown, owner?: string): boolean;
  state(tabId: unknown): LeaseHolder | null;
  live(tabId: unknown): LeaseEntry | null;
}

export function createLeaseTable({
  ttlMs = DEFAULT_TTL_MS,
  now = () => Date.now()
}: LeaseOptions = {}): LeaseTable {
  const table = new Map<string, LeaseEntry>();




  const held = (tabId: string): LeaseEntry | null => {
    const entry = table.get(tabId);
    if (!entry) return null;
    if (now() - entry.renewedAt >= entry.ttlMs) {
      table.delete(tabId);
      return null;
    }
    return entry;
  };

  const row = (tabId: unknown): LeaseHolder | null => {
    const entry = held(String(tabId));
    return entry ? { owner: entry.owner, expiresAt: entry.renewedAt + entry.ttlMs } : null;
  };

  const claim = (tabId: unknown, owner: string, ttl: number = ttlMs): LeaseClaimResult => {
    const key = String(tabId);
    const current = held(key);
    if (current && current.owner !== owner) return { granted: false, holder: row(key) };
    const span = Number(ttl) > 0 ? Number(ttl) : ttlMs;
    table.set(key, { owner, ttlMs: span, renewedAt: now() });
    return { granted: true, holder: row(key) };
  };

  const release = (tabId: unknown, owner?: string): boolean => {
    const key = String(tabId);
    const current = table.get(key);
    if (!current) return false;
    if (owner && current.owner !== owner) return false;
    table.delete(key);
    return true;
  };

  return {
    claim,
    release,
    state: (tabId: unknown) => row(String(tabId)),
    live: (tabId: unknown) => held(String(tabId))
  };
}

export { DEFAULT_TTL_MS };
