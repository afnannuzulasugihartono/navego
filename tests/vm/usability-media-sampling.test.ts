








import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';


const migrationUrl = new URL(
  '../../hosted/migrations/20260919171500_pre_8e_r5_media_fast_path.sql',
  import.meta.url
);
const migrationExists = fs.existsSync(migrationUrl);
const migration = migrationExists ? fs.readFileSync(migrationUrl, 'utf8') : '';
const localSource = fs.readFileSync(new URL('../../local/tools.ts', import.meta.url), 'utf8');

test('adds a versioned internal media.sample_at workflow with local seek semantics', () => {
  assert.equal(
    migrationExists,
    true,
    'R5 media fast-path migration must exist before implementation can pass'
  );
  assert.match(migration, /opera_register_workflow/);
  assert.match(migration, /media\.sample_at/);
  for (const method of ['media.state', 'media.pause', 'media.seek', 'media.play']) {
    assert.match(migration, new RegExp(method.replace('.', '\\.')));
  }
  assert.match(migration, /steps\.before\.result\.media\.paused/);
  assert.match(migration, /input\.seconds/);
});

test('media sampling does not seek by navigation or reload', () => {
  assert.equal(migrationExists, true);
  assert.doesNotMatch(migration, /"method"\s*:\s*"tabs\.(?:navigate|reload)"/);
  assert.doesNotMatch(migration, /(?:[?&#](?:t|start)=|time_continue)/i);
});

test('media tools stay off the local driver; the migration path remains for the hosted road only', () => {

  for (const name of ['media_state', 'media_play', 'media_pause', 'media_seek']) {
    assert.doesNotMatch(localSource, new RegExp(`name: '${name}'`), `'${name}' is not on the local surface`);
  }
});
