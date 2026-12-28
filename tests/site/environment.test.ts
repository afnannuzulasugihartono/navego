import test, { after } from 'node:test';
import assert from 'node:assert/strict';

import { SITE_ENVIRONMENT, SITE_ORIGIN, REST, AUTH_HOST, BILLING, UPDATE_FN, FEEDBACK, siteConfigFor } from '../../site/app/lib/environment.ts';
import { INDEX_ROBOTS, NOINDEX_ROBOTS, robotsFor, seoMeta } from '../../site/app/lib/seo.ts';

interface PagesWorker {
  fetch(request: Request, env: Record<string, unknown>): Promise<Response>;
}

const worker = (await import(new URL('../../site/worker/_worker.ts', import.meta.url).href) as { default: PagesWorker }).default;
const realFetch = globalThis.fetch;
after(() => {
  globalThis.fetch = realFetch;
});

const assets = {
  ASSETS: {
    async fetch() {
      return new Response('asset', { status: 200, headers: { 'content-type': 'text/plain' } });
    }
  }
};

test('the site defaults to production and never reads the development project', () => {
  assert.equal(SITE_ENVIRONMENT, 'production');
  assert.equal(SITE_ORIGIN, 'https://navego.pages.dev');
  assert.equal(REST, 'https://nenmkmtvjremqphfqnfw.supabase.co/rest/v1');
  assert.equal(AUTH_HOST, 'https://nenmkmtvjremqphfqnfw.supabase.co/auth/v1');
  assert.equal(BILLING, 'https://nenmkmtvjremqphfqnfw.supabase.co/functions/v1/navego-billing');
  assert.equal(UPDATE_FN, 'https://nenmkmtvjremqphfqnfw.supabase.co/functions/v1/navego-update');
  assert.equal(FEEDBACK, 'https://nenmkmtvjremqphfqnfw.supabase.co/functions/v1/navego-feedback');
  const robots = seoMeta({ title: 'T', description: 'D', path: '/harga' }).find((tag) => tag.name === 'robots');
  assert.equal(robots?.content, INDEX_ROBOTS);
  assert.equal(robotsFor('production'), INDEX_ROBOTS);
  assert.match(INDEX_ROBOTS, /\bindex\b/);
  assert.doesNotMatch(INDEX_ROBOTS, /noindex/);
  assert.equal(robotsFor('development'), NOINDEX_ROBOTS);
  assert.equal(robotsFor('production', true), NOINDEX_ROBOTS);
});

test('a development site build requires its own Supabase credentials and never falls back to production', () => {
  assert.throws(() => siteConfigFor({ VITE_NAVEGO_ENV: 'development' }), /VITE_SUPABASE_URL/);
  assert.throws(() => siteConfigFor({ VITE_NAVEGO_ENV: 'development', VITE_SUPABASE_URL: 'https://dev.supabase.co' }), /VITE_SUPABASE_ANON_KEY/);
  assert.throws(() => siteConfigFor({ VITE_NAVEGO_ENV: 'preview' }), /VITE_NAVEGO_ENV/);
  const dev = siteConfigFor({ VITE_NAVEGO_ENV: 'development', VITE_SUPABASE_URL: 'https://dev.supabase.co/', VITE_SUPABASE_ANON_KEY: 'dev-key' });
  assert.equal(dev.name, 'development');
  assert.equal(dev.siteOrigin, 'https://dev.navego.pages.dev');
  assert.equal(dev.supabaseUrl, 'https://dev.supabase.co');
  assert.equal(dev.supabaseAnonKey, 'dev-key');
});

test('the development site refuses to proxy billing without its own function URL', async () => {
  const calls: string[] = [];
  globalThis.fetch = (async (url: unknown) => {
    calls.push(String(url));
    return new Response('should not be called', { status: 200 });
  }) as typeof fetch;
  const response = await worker.fetch(new Request('https://dev.navego.pages.dev/invoice?invoice_id=x&token=y'), assets);
  assert.equal(response.status, 502);
  assert.equal(calls.length, 0, 'a development request never reaches the production billing function');
});

test('the development site uses the billing URL bound to the development environment', async () => {
  const calls: string[] = [];
  globalThis.fetch = (async (url: unknown) => {
    calls.push(String(url));
    return new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  const response = await worker.fetch(
    new Request('https://dev.navego.pages.dev/invoice?invoice_id=x&token=y'),
    { ...assets, NAVEGO_BILLING_URL: 'https://devproject.supabase.co/functions/v1/navego-billing' }
  );
  assert.equal(response.status, 200);
  assert.equal(calls[0], 'https://devproject.supabase.co/functions/v1/navego-billing?invoice_id=x&token=y');
});

test('the production site keeps its pinned billing URL', async () => {
  const calls: string[] = [];
  globalThis.fetch = (async (url: unknown) => {
    calls.push(String(url));
    return new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  const response = await worker.fetch(new Request('https://navego.pages.dev/invoice?invoice_id=x&token=y'), assets);
  assert.equal(response.status, 200);
  assert.equal(calls[0], 'https://nenmkmtvjremqphfqnfw.supabase.co/functions/v1/navego-billing?invoice_id=x&token=y');
});
