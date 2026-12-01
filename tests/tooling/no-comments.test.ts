import test from 'node:test';
import assert from 'node:assert/strict';
import { stripAll } from '../../scripts/dev/strip-comments.ts';

test('no source file carries a comment', async () => {
  const { total, changed } = await stripAll(false);
  assert.ok(total > 300, `the gate read ${total} files, so it is not reading the tree`);
  assert.deepEqual(changed, [], `${changed.length} files still carry comments:\n${changed.slice(0, 20).join('\n')}`);
});