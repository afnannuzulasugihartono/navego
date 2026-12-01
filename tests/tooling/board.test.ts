




import test from 'node:test';
import assert from 'node:assert/strict';
import { renderBoard, type BoardRow } from '../../scripts/dev/agent-fleet/board.ts';

const row: BoardRow = {
  id: '20261129-first-screen-price',
  surface: 'website',
  gate: 'building',
  artifact: 'https://navego.pages.dev/',
  lastFailure: 'missing: Mulai $1',
  attempts: 1,
};

test('the board names the gate, artifact, last failure and attempts', () => {
  const text = renderBoard([row]);
  assert.match(text, /\| task \| surface \| gate \| artifact \| last failed \| attempts \|/);
  assert.match(text, /20261129-first-screen-price/);
  assert.match(text, /missing: Mulai \$1/);
  assert.match(text, /\| 1 \|$/m);
});

test('a blocked row keeps its reason', () => {
  const text = renderBoard([{ ...row, gate: 'blocked', lastFailure: 'overflow at 375px', attempts: 3 }]);
  assert.match(text, /overflow at 375px/);
  assert.match(text, /blocked/);
});
