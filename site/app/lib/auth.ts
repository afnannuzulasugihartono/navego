// decisions.json -> site-auth-01, site-session-state-01
// decisions.json -> site-auth-return-path-01
// decisions.json -> site-auth-01






export const PUBLISHABLE_KEY = 'sb_publishable_jAbS_QIQsmXQA-Rj8RWPcg_JVeBedJ6';
export const REST = 'https://nenmkmtvjremqphfqnfw.supabase.co/rest/v1';
export const AUTH_HOST = 'https://nenmkmtvjremqphfqnfw.supabase.co/auth/v1';
export const BILLING = 'https://nenmkmtvjremqphfqnfw.supabase.co/functions/v1/navego-billing';
export const UPDATE_FN = 'https://nenmkmtvjremqphfqnfw.supabase.co/functions/v1/navego-update';

const ACCESS_KEY = 'navego-access-token';
const REFRESH_KEY = 'navego-refresh-token';
const EMAIL_KEY = 'navego-session-email';
const SESSION_EVENT = 'navego:session';
const RETURNABLE = /^\.\/[A-Za-z0-9._~/?=&%#-]*$/;
const SAME_SITE_RETURNABLE = /^\/(?!\/)[A-Za-z0-9._~/?=&%#-]*$/;






export function safeReturnPath(asked: string): string | null {
  const value = String(asked || '').trim();
  if (!value) return null;
  if (RETURNABLE.test(value)) return value;
  if (SAME_SITE_RETURNABLE.test(value)) return value;
  return null;
}



type LockManagerLike = { request: (name: string, run: () => Promise<string | null>) => Promise<string | null> };
type EventTargetLike = {
  addEventListener: (name: string, run: (event: Event) => void) => void;
  removeEventListener: (name: string, run: (event: Event) => void) => void;
};
const browserGlobals = globalThis as {
  location?: { search?: string };
  navigator?: { locks?: LockManagerLike };
  window?: EventTargetLike & { dispatchEvent: (event: Event) => boolean };
  localStorage?: { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void; removeItem: (key: string) => void };
};

export function getReturnTo(): string {
  const asked = new URLSearchParams(browserGlobals.location?.search ?? '').get('next') || '';
  return safeReturnPath(asked) || './dashboard';
}

export function getStoredToken(): string | null {
  try {
    return browserGlobals.localStorage?.getItem(ACCESS_KEY) ?? null;
  } catch {
    return null;
  }
}

export function storeToken(token: string | null) {
  try {
    if (token) browserGlobals.localStorage?.setItem(ACCESS_KEY, token);
    else browserGlobals.localStorage?.removeItem(ACCESS_KEY);
  } catch {
  }
}

export function getRefreshToken(): string | null {
  try {
    return browserGlobals.localStorage?.getItem(REFRESH_KEY) ?? null;
  } catch {
    return null;
  }
}

export function storeRefreshToken(token: string | null) {
  try {
    if (token) browserGlobals.localStorage?.setItem(REFRESH_KEY, token);
    else browserGlobals.localStorage?.removeItem(REFRESH_KEY);
  } catch {
  }
}

export function clearSession() {
  storeToken(null);
  storeRefreshToken(null);
  storeEmail(null);
  announceSession(null);
}




export function getStoredEmail(): string | null {
  try {
    if (!browserGlobals.localStorage?.getItem(ACCESS_KEY)) return null;
    return browserGlobals.localStorage.getItem(EMAIL_KEY);
  } catch {
    return null;
  }
}

export function storeEmail(email: string | null) {
  try {
    if (email) browserGlobals.localStorage?.setItem(EMAIL_KEY, email);
    else browserGlobals.localStorage?.removeItem(EMAIL_KEY);
  } catch {
  }
}



export function announceSession(email: string | null) {
  try {
    browserGlobals.window?.dispatchEvent(new CustomEvent(SESSION_EVENT, { detail: email }));
  } catch {
  }
}

export function onSessionChange(run: (email: string | null) => void): () => void {
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<string | null>).detail;

    if (typeof detail !== 'string') {
      run(getStoredEmail());
      return;
    }
    run(detail);
  };
  browserGlobals.window?.addEventListener(SESSION_EVENT, handler);
  browserGlobals.window?.addEventListener('storage', handler);
  return () => {
    browserGlobals.window?.removeEventListener(SESSION_EVENT, handler);
    browserGlobals.window?.removeEventListener('storage', handler);
  };
}

export async function proveSession(accessToken: string): Promise<{ email?: string; error?: string | number }> {
  const response = await fetch(`${AUTH_HOST}/user`, {
    headers: { apikey: PUBLISHABLE_KEY, authorization: `Bearer ${accessToken}` }
  });
  if (!response.ok) return { error: response.status };
  const user = await response.json() as { email?: unknown; session?: { refresh_token?: unknown } } | null;
  const refreshed = user?.session?.refresh_token;
  if (typeof refreshed === 'string' && refreshed.length > 0) storeRefreshToken(refreshed);
  if (typeof user?.email !== 'string' || user.email.length === 0) return { error: 'tanpa-email' };
  storeEmail(user.email);
  announceSession(user.email);
  return { email: user.email };
}







const REFRESH_LOCK = 'navego-token-refresh';



async function renewOnce(): Promise<string | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;
  let response: Response;
  try {
    response = await fetch(`${AUTH_HOST}/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { apikey: PUBLISHABLE_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken })
    });
  } catch {
    return null;
  }
  if (response.status === 400 || response.status === 401) {
    clearSession();
    return null;
  }
  if (!response.ok) return null;
  const renewed = await response.json().catch(() => null) as { access_token?: unknown; refresh_token?: unknown; user?: { email?: unknown } } | null;
  if (typeof renewed?.access_token !== 'string' || renewed.access_token.length === 0) return null;
  storeToken(renewed.access_token);
  if (typeof renewed.refresh_token === 'string' && renewed.refresh_token.length > 0) storeRefreshToken(renewed.refresh_token);
  if (typeof renewed.user?.email === 'string' && renewed.user.email.length > 0) storeEmail(renewed.user.email);
  return renewed.access_token;
}

const withRefreshLock = async (run: () => Promise<string | null>): Promise<string | null> => {
  const locks = browserGlobals.navigator?.locks;
  return locks && typeof locks.request === 'function' ? locks.request(REFRESH_LOCK, run) : run();
};

let renewal: Promise<string | null> | null = null;

export function renewAccessToken(): Promise<string | null> {
  if (renewal) return renewal;
  const seen = getStoredToken();
  renewal = withRefreshLock(async () => {

    const current = getStoredToken();
    if (current && current !== seen) return current;
    return renewOnce();
  }).finally(() => {
    renewal = null;
  });
  return renewal;
}



export async function ensureSession(): Promise<string | null> {
  const stored = getStoredToken();
  if (stored) {
    const proof = await proveSession(stored).catch(() => ({}));
    if (proof && 'email' in proof) return stored;
  }
  return renewAccessToken();
}




export async function sessionAccount(): Promise<string | null> {
  const stored = getStoredToken();
  if (!stored) return null;
  const proof = await proveSession(stored).catch(() => ({}));
  if (proof && 'email' in proof) return proof.email ?? null;
  const renewed = await renewAccessToken();
  if (!renewed) return null;
  const afterRenewal = await proveSession(renewed).catch(() => ({}));
  if (afterRenewal && 'email' in afterRenewal) return afterRenewal.email ?? null;
  storeEmail(null);
  return null;
}

export function headersFor(token: string) {
  return { apikey: PUBLISHABLE_KEY, authorization: `Bearer ${token}`, 'content-type': 'application/json' };
}
