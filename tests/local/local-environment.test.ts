import test from 'node:test';
import assert from 'node:assert/strict';

import { PRODUCTION_ENVIRONMENT, localEnvironment } from '../../local/environment.js';
import { authorizeUrl, loginInstructions } from '../../local/oauth.js';

test('the local driver defaults to the production project and site', () => {
  assert.equal(localEnvironment({}), PRODUCTION_ENVIRONMENT);
  assert.equal(localEnvironment({}).supabaseProjectRef, 'nenmkmtvjremqphfqnfw');
  assert.equal(localEnvironment({}).siteOrigin, 'https://navego.pages.dev');
  assert.equal(localEnvironment({}).bridgeUrl, 'https://nenmkmtvjremqphfqnfw.supabase.co/functions/v1/navego-bridge');
});

test('development uses its own Supabase project and never falls back to production', () => {
  const dev = localEnvironment({ NAVEGO_ENV: 'development', NAVEGO_SUPABASE_URL: 'https://devproject.supabase.co/' });
  assert.equal(dev.name, 'development');
  assert.equal(dev.supabaseUrl, 'https://devproject.supabase.co');
  assert.equal(dev.bridgeUrl, 'https://devproject.supabase.co/functions/v1/navego-bridge');
  assert.equal(dev.billingUrl, 'https://devproject.supabase.co/functions/v1/navego-billing');
  assert.equal(dev.updateBaseUrl, 'https://devproject.supabase.co/functions/v1/navego-update');
  assert.equal(dev.authorizeUrl, 'https://devproject.supabase.co/auth/v1/oauth/authorize');
  assert.equal(dev.siteOrigin, 'https://dev.navego.pages.dev');
  assert.equal(localEnvironment({ NAVEGO_ENV: 'development', NAVEGO_SUPABASE_URL: 'https://devproject.supabase.co', NAVEGO_SITE_ORIGIN: '' }).siteOrigin, 'https://dev.navego.pages.dev');
  assert.equal(localEnvironment({ NAVEGO_ENV: 'development', NAVEGO_SUPABASE_URL: 'https://devproject.supabase.co', NAVEGO_SITE_ORIGIN: 'https://staging.example/' }).siteOrigin, 'https://staging.example');
  assert.equal(localEnvironment({ NAVEGO_ENV: 'production' }), PRODUCTION_ENVIRONMENT);
  assert.throws(() => localEnvironment({ NAVEGO_ENV: 'preview' }), /NAVEGO_ENV/);
  assert.throws(() => localEnvironment({ NAVEGO_ENV: 'development' }), /NAVEGO_SUPABASE_URL/);
  assert.throws(() => localEnvironment({ NAVEGO_ENV: 'development', NAVEGO_SUPABASE_URL: 'http://devproject.supabase.co' }), /https/);
});

test('the sign-in URL and instructions follow the selected environment', () => {
  const dev = { NAVEGO_ENV: 'development', NAVEGO_SUPABASE_URL: 'https://devproject.supabase.co' };
  assert.match(authorizeUrl('verifier', 'state', dev), /^https:\/\/devproject\.supabase\.co\/auth\/v1\/oauth\/authorize\?/);
  assert.match(loginInstructions(dev), /https:\/\/devproject\.supabase\.co\/auth\/v1\/oauth\/authorize/);
  assert.match(authorizeUrl('verifier', 'state', {}), /^https:\/\/nenmkmtvjremqphfqnfw\.supabase\.co\/auth\/v1\/oauth\/authorize\?/);
});
