// @last-edited: 2026-11-29 UTC+7.
// @title: funnel-ui-steps - the three UI steps the site already sends must reach the funnel table.
// @state: 5 integration locks; skipped unless NAVEGO_TEST_DATABASE_URL points at a disposable database with the migrations applied.
// @dependencies: node:test, node:assert/strict, pg.

// The site already posts ui.click, ui.scroll and ui.dwell with label, depth and seconds in meta.
// opera_funnel_record drops every name outside its closed whitelist, so those rows never land and the decision point stays invisible.
// These assertions drive the real function: the whitelist, the meta passthrough, the closed-list guard and the dedupe have to hold together.

import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from 'pg';

const DATABASE_URL = process.env.NAVEGO_TEST_DATABASE_URL;

const record = (client: Client, name: string, path: string, anon: string, meta: object) =>
  client.query('select public.opera_funnel_record($1, $2, $3, $4::jsonb)', [
    name,
    path,
    anon,
    JSON.stringify(meta)
  ]);

const rowsFor = async (client: Client, anon: string) =>
  (await client.query('select name, path, meta, user_id from public.opera_funnel_events where anon_id = $1 order by id', [anon])).rows;

const drive = async (anon: string, body: (client: Client) => Promise<void>): Promise<void> => {
  if (DATABASE_URL === undefined) return;
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();
  try {
    await client.query('select set_config($1, $2, false)', ['request.jwt.claim.sub', '']);
    await client.query('delete from public.opera_funnel_events where anon_id = $1', [anon]);
    await body(client);
  } finally {
    await client.query('delete from public.opera_funnel_events where anon_id = $1', [anon]);
    await client.end();
  }
};

test('ui.click lands the label and path the site already sends', { skip: DATABASE_URL === undefined }, async () => {
  const anon = 'funnel-ui-click-landing';
  await drive(anon, async (client) => {
    await record(client, 'ui.click', '/harga', anon, { label: 'pricing' });
    const rows = await rowsFor(client, anon);
    assert.equal(rows.length, 1, 'a declared click step must produce exactly one funnel row');
    assert.equal(rows[0].name, 'ui.click');
    assert.equal(rows[0].path, '/harga', 'the path the browser sent is kept');
    assert.deepEqual(rows[0].meta, { label: 'pricing' }, 'the label survives the write');
    assert.equal(rows[0].user_id, null, 'a visitor who is not signed in carries no account id');
  });
});

test('ui.scroll and ui.dwell land their numeric meta', { skip: DATABASE_URL === undefined }, async () => {
  const anon = 'funnel-ui-numeric-meta';
  await drive(anon, async (client) => {
    await record(client, 'ui.scroll', '/', anon, { depth: 50 });
    await record(client, 'ui.dwell', '/', anon, { seconds: 30 });
    const rows = await rowsFor(client, anon);
    assert.equal(rows.length, 2, 'a scroll depth and a dwell duration are two steps, not one');
    assert.equal(rows[0].name, 'ui.scroll');
    assert.equal(rows[0].meta.depth, 50, 'the depth is a number, not a string');
    assert.equal(rows[1].name, 'ui.dwell');
    assert.equal(rows[1].meta.seconds, 30, 'the duration is a number, not a string');
  });
});

test('a name the browser never sends still inserts nothing', { skip: DATABASE_URL === undefined }, async () => {
  const anon = 'funnel-ui-unlisted-name';
  await drive(anon, async (client) => {
    await record(client, 'ui.fake', '/', anon, { label: 'pricing' });
    assert.equal((await rowsFor(client, anon)).length, 0, 'the closed list still refuses a made-up name');
  });
});

test('a repeated identical step still collapses inside the five-second window', { skip: DATABASE_URL === undefined }, async () => {
  const anon = 'funnel-ui-dedupe';
  await drive(anon, async (client) => {
    await record(client, 'ui.click', '/harga', anon, { label: 'pricing' });
    await record(client, 'ui.click', '/harga', anon, { label: 'pricing' });
    assert.equal((await rowsFor(client, anon)).length, 1, 'a re-render is not a second visitor');
  });
});

test('an existing name still inserts through the same function', { skip: DATABASE_URL === undefined }, async () => {
  const anon = 'funnel-ui-existing-name';
  await drive(anon, async (client) => {
    await record(client, 'plan.view', '/harga', anon, {});
    const rows = await rowsFor(client, anon);
    assert.equal(rows.length, 1, 'the whitelist gains steps without losing the ones already there');
    assert.equal(rows[0].name, 'plan.view');
  });
});
