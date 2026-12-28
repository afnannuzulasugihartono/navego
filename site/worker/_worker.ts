const PRODUCTION_FUNCTION_URL = 'https://nenmkmtvjremqphfqnfw.supabase.co/functions/v1/navego-billing';
const PRODUCTION_HOST = 'navego.pages.dev';
const DEVELOPMENT_HOST = 'dev.navego.pages.dev';
const PAGE_PATH = '/invoice';
const PAGE_POLICY = "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";

const PAGE_HEADERS = Object.freeze({
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'x-robots-tag': 'noindex, nofollow',
  'content-security-policy': PAGE_POLICY
});

interface PagesEnv {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
  NAVEGO_ENV?: string;
  NAVEGO_BILLING_URL?: string;
}

interface WorkerConfig {
  readonly development: boolean;
  readonly functionUrl: string;
  readonly siteOrigin: string;
  readonly missing: string;
}

function configFor(request: Request, env: PagesEnv): WorkerConfig {
  const url = new URL(request.url);
  const development = url.hostname === DEVELOPMENT_HOST || env?.NAVEGO_ENV === 'development';
  if (!development) {
    return { development: false, functionUrl: PRODUCTION_FUNCTION_URL, siteOrigin: `https://${PRODUCTION_HOST}`, missing: '' };
  }
  const functionUrl = String(env?.NAVEGO_BILLING_URL ?? '').trim();
  return {
    development: true,
    functionUrl,
    siteOrigin: url.origin,
    missing: functionUrl ? '' : 'the development site needs NAVEGO_BILLING_URL; it will not fall back to the production project'
  };
}





async function askFunction(request: Request, functionUrl: string): Promise<Response> {
  const target = new URL(functionUrl);
  target.search = new URL(request.url).search;
  const headers = new Headers();
  for (const name of ['accept', 'content-type']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const init: RequestInit = { method: request.method, headers, redirect: 'manual' };
  if (request.method !== 'GET' && request.method !== 'HEAD') init.body = await request.arrayBuffer();
  return fetch(target.toString(), init);
}










function pageLocation(location: string | null, functionUrl: string): string {
  if (!location) return '';
  let at: URL;
  try {
    at = new URL(location, functionUrl);
  } catch {
    return '';
  }
  const fn = new URL(functionUrl);
  const ours = location.startsWith('/') || at.origin === fn.origin;
  if (!ours) return '';
  return `${PAGE_PATH}${at.search}`;
}





const looksLikePage = (body: string): boolean => /^\s*(<!doctype html|<html[\s>])/i.test(body);





function failure(): Response {
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Invoice</title><style>body{font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;max-width:44rem;margin:1.5rem auto;padding:0 1rem;color:#111}</style></head><body><h1>The invoice could not be loaded just now.</h1><p>Nothing has changed. Try again in a moment.</p></body></html>';
  return new Response(html, { status: 502, headers: PAGE_HEADERS });
}

async function serveInvoice(request: Request, config: WorkerConfig): Promise<Response> {
  if (config.missing) {
    console.error('INVOICE_PROXY_REFUSED', config.missing);
    return failure();
  }
  let upstream: Response;
  try {
    upstream = await askFunction(request, config.functionUrl);
  } catch (error) {
    console.error('INVOICE_PROXY_FAILED', error instanceof Error ? error.message : String(error));
    return failure();
  }
  if (upstream.status >= 300 && upstream.status < 400) {
    const location = upstream.headers.get('location') || '';
    const headers = new Headers({ 'cache-control': 'no-store' });
    const rewritten = pageLocation(location, config.functionUrl);
    if (rewritten) headers.set('location', rewritten);
    else if (location) headers.set('location', location);
    return new Response(null, { status: upstream.status, headers });
  }
  const body = await upstream.text();
  const type = upstream.headers.get('content-type') || '';
  if (type.includes('text/html') || looksLikePage(body)) {
    return new Response(body, { status: upstream.status, headers: PAGE_HEADERS });
  }
  return new Response(body, {
    status: upstream.status,
    headers: {
      'content-type': type || 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'x-robots-tag': 'noindex, nofollow'
    }
  });
}






const REGION_PATH = '/api/region';

function regionFrom(request: Request): string | null {
  const cf = (request as Request & { cf?: { country?: unknown } }).cf;
  const raw = typeof cf?.country === 'string' ? cf.country : request.headers.get('cf-ipcountry');
  const country = String(raw ?? '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(country) ? country : null;
}









const LEGACY_HOSTS = new Set(['opera-agent.pages.dev']);

function canonicalRedirect(request: Request, siteOrigin: string): Response {
  const asked = new URL(request.url);
  return new Response(null, {
    status: 301,
    headers: { location: `${siteOrigin}${asked.pathname}${asked.search}${asked.hash}` }
  });
}

export default {
  async fetch(request: Request, env: PagesEnv): Promise<Response> {
    const url = new URL(request.url);
    const config = configFor(request, env);
    if (LEGACY_HOSTS.has(url.hostname)) return canonicalRedirect(request, config.siteOrigin);
    const path = url.pathname;
    if (path === '/index' || path === '/index.html') return new Response(null, { status: 301, headers: { location: '/' } });
    if (path === '/404.html') return env.ASSETS.fetch(request);
    if (path === REGION_PATH) {
      return new Response(JSON.stringify({ country: regionFrom(request) }), {
        status: 200,
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
      });
    }

    if (path === '/beranda' || path === '/beranda.html') {
      const asked = new URL(request.url);
      return new Response(null, { status: 301, headers: { location: `/${asked.search}${asked.hash}` } });
    }
    if (path === '/googleeff3efb1a2e4c74e.html') return env.ASSETS.fetch(request);
    if (path.endsWith('.html')) {
      const pretty = path.slice(0, -'.html'.length) || '/';
      const asked = new URL(request.url);
      const suffix = `${asked.search}${asked.hash}`;
      return new Response(null, { status: 301, headers: { location: `${pretty}${suffix}` } });
    }
    if (path === PAGE_PATH || path === `${PAGE_PATH}/`) return serveInvoice(request, config);
    const asset = await env.ASSETS.fetch(request);
    if (asset.status !== 404) return asset;
    const notFound = await env.ASSETS.fetch(new Request(new URL('/404.html', request.url)));
    return new Response(notFound.body, { status: 404, headers: notFound.headers });
  }
};
