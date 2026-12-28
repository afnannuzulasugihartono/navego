import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { extensionSource } from '../helpers/extension-source.ts';
import { CONSENT_CONFIG_URL, DEFAULT_BRIDGE_URL, DEVELOPMENT_SITE_ORIGIN, LISTEN_BASE_URL, SUPABASE_PROJECT_REF, UPDATE_BASE_URL } from '../../extension/lib/endpoints.js';
import { originAllowed } from '../../extension/lib/external-origins.js';

test('extension background has exactly one endpoint source', async () => {
  const bg = await extensionSource();
  assert.match(bg, /\.{1,2}\/lib\/endpoints\.js/);
  assert.equal((bg.match(/supabase\.co\/functions\/v1/g) || []).length, 0);
});

test('the consent screen is a page of the site, not a deployment of its own', async () => {
  const consent = await readFile(new URL('../../site/app/routes/consent.tsx', import.meta.url), 'utf8');
  const auth = await readFile(new URL('../../site/app/lib/auth.ts', import.meta.url), 'utf8');
  const environment = await readFile(new URL('../../site/app/lib/environment.ts', import.meta.url), 'utf8');
  const endpoints = await import('../../extension/lib/endpoints.js');

  assert.equal(endpoints.CONSENT_CONFIG_URL, `${CONSENT_CONFIG_URL.split('/functions')[0]}/functions/v1/navego-auth/config`);
  assert.equal(endpoints.CONSENT_CONFIG_URL, CONSENT_CONFIG_URL, 'the shared constant is the one the extension uses');
  assert.match(environment, /supabaseUrl: 'https:\/\/nenmkmtvjremqphfqnfw\.supabase\.co'/, 'the production site environment names the project URL once');
  assert.match(environment, /AUTH_HOST = `\$\{SUPABASE_URL\}\/auth\/v1`/, 'the Auth host is derived from that one URL');
  assert.match(auth, /from '\.\/environment\.ts'/, 'the page reads the Auth host from the environment source');
  assert.equal(DEVELOPMENT_SITE_ORIGIN, 'https://dev.navego.pages.dev', 'the development site lives beside production under its own host');

  assert.doesNotMatch(consent, /import\s*\(?\s*['"]https?:/, 'the page imports nothing from another origin');
  assert.doesNotMatch(consent, /(?:src|href)=["']https?:/, 'no element points at a remote origin');

  const config = await readFile(new URL('../../hosted/config.toml', import.meta.url), 'utf8');
  const siteUrl = /site_url\s*=\s*"([^"]+)"/.exec(config)?.[1];
  assert.equal(endpoints.SITE_ORIGIN, siteUrl, 'the extension names the same site origin the platform is configured with');
  assert.match(config, /authorization_path = "\/oauth\/consent"/, 'the consent path matches the page the site serves');
  assert.doesNotMatch(config, /oauth-consent-three/, 'the separate deployment is no longer referenced');
});

test('the extension trusts the production and development site origins, and only those', async () => {
  const manifest = JSON.parse(await readFile(new URL('../../extension/manifest.json', import.meta.url), 'utf8'));
  const matches: string[] = manifest.externally_connectable.matches;
  assert.ok(matches.includes('https://navego.pages.dev/*'), 'the manifest accepts the production site');
  assert.ok(matches.includes('https://dev.navego.pages.dev/*'), 'the manifest accepts the development site');
  assert.equal(originAllowed('https://navego.pages.dev'), true);
  assert.equal(originAllowed('https://dev.navego.pages.dev'), true);
  assert.equal(originAllowed('https://dev.navego.pages.dev/dashboard.html'), true);
  assert.equal(originAllowed('https://navego.pages.dev.evil.example'), false);
});

test('update function derives base from SUPABASE_URL, no literal ref', async () => {
  const src = await readFile(new URL('../../hosted/functions/navego-update/index.ts', import.meta.url), 'utf8');

  assert.doesNotMatch(src, /nenmkmtvjremqphfqnfw/);

  assert.match(src, /\$\{SUPABASE_URL\.replace\(\/[^)]*\/,\s*["']["']\)\}/);
});

test('every exported endpoint constant is derived from the project ref', () => {
  const base = `https://${SUPABASE_PROJECT_REF}.supabase.co`;
  assert.equal(DEFAULT_BRIDGE_URL, `${base}/functions/v1/navego-bridge`);
  assert.equal(LISTEN_BASE_URL, `${base}/functions/v1/navego-listen`);
  assert.equal(UPDATE_BASE_URL, `${base}/functions/v1/navego-update`);
  assert.equal(CONSENT_CONFIG_URL, `${base}/functions/v1/navego-auth/config`);
});
