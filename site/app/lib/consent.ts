









export type ConsentChoice = 'granted' | 'denied' | null;

function cookieValue(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

function writeCookie(name: string, value: string, maxAgeSeconds = 31_536_000): void {
  if (typeof document === 'undefined') return;
  const secure = typeof location !== 'undefined' && location.protocol === 'https:' ? '; secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAgeSeconds}; samesite=lax${secure}`;
}

export function readConsent(): ConsentChoice {
  const value = cookieValue('navego_consent');
  return value === 'granted' || value === 'denied' ? value : null;
}

export function storeConsent(choice: 'granted' | 'denied'): void {
  writeCookie('navego_consent', choice);
}

export function readRegionCookie(): string | null {
  const value = cookieValue('navego_region');
  return value && /^[A-Z]{2}$/.test(value) ? value : null;
}

export function storeRegionCookie(code: string): void {
  if (!/^[A-Z]{2}$/.test(code)) return;
  writeCookie('navego_region', code);
}
