




import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('the pricing page says a signed-out buyer may pay and claim later', () => {
  const page = fs.readFileSync(new URL('../../site/app/routes/harga.tsx', import.meta.url), 'utf8');
  assert.match(page, /tanpa akun/i, 'the new path is discoverable before the click');
  assert.match(page, /klaim/i, 'the buyer knows what happens after paying');
});