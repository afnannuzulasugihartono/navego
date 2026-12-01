




import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url);
const script = new URL('../../local/postinstall.js', import.meta.url);

const run = (env: Record<string, string>) => {
  const result = execFileSync(process.execPath, [fileURLToPath(script)], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
    cwd: fileURLToPath(root),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return result;
};

test('not global install exits 0 with no output about installing', () => {
  const out = run({ npm_config_global: 'false', OT_SUPPRESS: '1' });
  assert.equal(typeof out, 'string');
  assert.doesNotMatch(out, /extension registered/);
});

test('CI=true exits 0 and does not attempt the install', () => {
  const out = run({ npm_config_global: 'true', CI: 'true' });
  assert.equal(out, '');
});

test('NAVEGO_NO_INSTALL=1 exits 0 silently', () => {
  const out = run({ npm_config_global: 'true', NAVEGO_NO_INSTALL: '1' });
  assert.equal(out, '');
});

test('NAVEGO_NO_INSTALL=1 exits 0 silently (the renamed opt-out)', () => {
  const out = run({ npm_config_global: 'true', NAVEGO_NO_INSTALL: '1' });
  assert.equal(out, '');
});
