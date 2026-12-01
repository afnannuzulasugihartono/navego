







const FALLBACK_ORIGINS = Object.freeze([
  'chrome-extension://ofgemipoobcnbjkfanmofjbdonjapmgl',
  'chrome-extension://ohbbpamcljckmjhcpkcmefdobkoeaick',
  'https://navego.pages.dev',
]);

export const CORS_DEFAULT_ORIGINS = FALLBACK_ORIGINS;

interface OriginRequest {
  headers: Headers;
}

declare const Deno: { env?: { get(name: string): string | undefined } | undefined } | undefined;

export function resolveAllowedOrigin(req: OriginRequest, defaults?: string[] | readonly string[]): string | null {
  const list = Array.isArray(defaults) && defaults.length > 0 ? defaults : FALLBACK_ORIGINS;

  const raw = typeof Deno !== 'undefined' && Deno.env
    ? Deno.env.get('CORS_ALLOWED_ORIGINS') || ''
    : (typeof process !== 'undefined' && process.env ? process.env.CORS_ALLOWED_ORIGINS || '' : '');
  const configured = String(raw).split(',').map((s) => s.trim()).filter(Boolean);
  const allowed = new Set(configured.length > 0 ? configured : list);
  const origin = req && req.headers && typeof req.headers.get === 'function'
    ? String(req.headers.get('origin') || '')
    : '';
  if (!origin) return null;
  return allowed.has(origin) ? origin : null;
}
