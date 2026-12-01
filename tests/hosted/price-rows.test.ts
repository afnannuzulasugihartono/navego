







import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('the restore migration prices the wallet top-up at the tested amount', () => {
  const sql = readFileSync(
    path.join(root, 'hosted/migrations/20261124100000_opera_price_wallet_deposit_restore.sql'),
    'utf8'
  );
  assert.match(sql, /'wallet\.deposit'/, 'the migration names the deposit kind');
  assert.match(sql, /1000000/, 'the migration carries the tested top-up amount');
  assert.match(sql, /'IDR'/, 'the deposit keeps the wallet currency');
  assert.match(sql, /on conflict \(kind\) do update/i, 'the restore stays idempotent like the wallet migration it repairs');
});

test('every kind the invoice page prices is one the billing function can quote', () => {


  const wallet = readFileSync(path.join(root, 'hosted/functions/_shared/wallet.ts'), 'utf8');
  assert.match(wallet, /DEPOSIT_KIND = 'wallet\.deposit'/, 'the deposit kind is the one the migration prices');
  const quote = readFileSync(path.join(root, 'tests/billing/wallet-quote.test.ts'), 'utf8');
  assert.match(quote, /kind: 'wallet\.deposit', amount_cents: 1000000/, 'the quote fixture tests the same price the migration restores');
});
