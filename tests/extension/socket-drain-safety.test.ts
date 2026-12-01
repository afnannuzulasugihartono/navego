









import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../../extension/lib/socket-client.js', import.meta.url), 'utf8');

test('the drain skips an entry it cannot use instead of dereferencing it', () => {
  const drain = source.slice(source.indexOf('const drain = async ()'), source.indexOf('function connect()'));
  assert.match(drain, /const command = takeQueue\.shift\(\);\s*\n\s*if \(!command \|\| typeof command !== 'object'\) \{/,
    'a shifted entry is checked before any field of it is read');
  assert.match(drain, /onState\(\{ status: 'skipped'/, 'the skip is reported, not swallowed');
  assert.match(drain, /unsent/, 'an entry that cannot be completed is named by id');
});

test('a completion frame that cannot be sent fails its own command, not the drain', () => {
  const drain = source.slice(source.indexOf('const drain = async ()'), source.indexOf('function connect()'));
  assert.match(drain, /try \{\s*\n\s*sendFrame\(completionFrame\(/,
    'sendFrame sits inside its own try, after the guard already proved command is an object');
  assert.match(drain, /draining = false;/, 'the finally still releases the drain');
});

test('the queue only ever holds entries it can run', () => {
  const onmessage = source.slice(source.indexOf('next.onmessage ='), source.indexOf('next.onclose'));
  assert.match(onmessage, /const command = normalizeCommand\(message\);\s*if \(command\?\.id\)\s*takeQueue\.push\(command\);/,
    'an unusable frame never enters the queue in the first place');
});
