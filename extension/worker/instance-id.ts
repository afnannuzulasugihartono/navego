










const KEY = 'instanceId';

export function newInstanceId() {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const bytes = new Uint8Array(16);
  c.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function instanceId() {
  const stored = await chrome.storage.local.get(KEY);
  const known = String(stored?.[KEY] || '').trim();
  if (known) return known;
  const created = newInstanceId();
  await chrome.storage.local.set({ [KEY]: created });
  return created;
}






export async function cookieInstanceId() {
  const stored = await chrome.storage.local.get('oaDeviceCookieId');
  const value = String(stored?.oaDeviceCookieId || '').trim();
  return value ? `b:${value}`.slice(0, 64) : '';
}

export async function pairIdentity() {
  const cookie = await cookieInstanceId();
  const legacy = await instanceId();
  return { cookie, legacy };
}
