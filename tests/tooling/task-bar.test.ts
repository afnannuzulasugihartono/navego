







import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('the hub binds every job to its own verdict, not to the suite', () => {
  const hub = fs.readFileSync(new URL('../../AGENTS.md', import.meta.url), 'utf8');
  for (const sentinel of [/Test the work by the work/, /never by the suite/, /the objective reached is the verdict/]) {
    assert.match(hub, sentinel, `AGENTS.md carries ${sentinel}`);
  }
});
