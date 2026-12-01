import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { parseCallArgs, callRequest, readReply, plainResult, ensureBridge } from '../../local/bin/navego-call.js';

test('a tool name alone calls the local road with empty arguments', () => {
  const options = parseCallArgs(['browser_status']);
  assert.equal(options.tool, 'browser_status');
  assert.deepEqual(options.params, {});
  assert.equal(options.mode, 'local');
  assert.equal(options.timeoutMs, 60000);
});

test('params are inline JSON, an = form, a data alias, or a file', () => {
  assert.deepEqual(parseCallArgs(['browser_read_page', '--params', '{"tabId": 12}']).params, { tabId: 12 });
  assert.deepEqual(parseCallArgs(['browser_read_page', '--params={"tabId": 13}']).params, { tabId: 13 });
  assert.deepEqual(parseCallArgs(['browser_read_page', '-d', '{"tabId": 14}']).params, { tabId: 14 });
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'navego-call-')), 'params.json');
  fs.writeFileSync(file, '{"tabId": 15}');
  assert.deepEqual(parseCallArgs(['browser_read_page', '--params', `@${file}`]).params, { tabId: 15 });
});

test('the mode and the budget are named and bounded', () => {
  assert.equal(parseCallArgs(['browser_status', '--mode', 'cloud']).mode, 'cloud');
  assert.equal(parseCallArgs(['browser_status', '--mode=cloud']).mode, 'cloud');
  assert.equal(parseCallArgs(['browser_status', '--timeout-ms', '5000']).timeoutMs, 5000);
  assert.throws(() => parseCallArgs(['browser_status', '--mode', 'sideways']), /local or cloud/);
  assert.throws(() => parseCallArgs(['browser_status', '--timeout-ms', '10']), /at least 1000/);
});

test('a bad tool name, an unknown flag, or a non-object body is refused before a browser is touched', () => {
  assert.throws(() => parseCallArgs([]), /tool name/);
  assert.throws(() => parseCallArgs(['Browser Status']), /tool name/);
  assert.throws(() => parseCallArgs(['browser_status', '--wat']), /unknown argument/);
  assert.throws(() => parseCallArgs(['browser_status', '--params', '[1,2]']), /JSON object/);
  assert.throws(() => parseCallArgs(['browser_status', '--params', 'not json']), /JSON object/);
});

test('the request is one JSON-RPC line naming the tool and its arguments', () => {
  const request = callRequest('browser_read_page', { tabId: 12 });
  assert.ok(request.endsWith('\n'));
  assert.deepEqual(JSON.parse(request), {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: { name: 'browser_read_page', arguments: { tabId: 12 } }
  });
});

test('a success answers ok, a refused tool and an rpc error answer not-ok', () => {
  assert.deepEqual(readReply('{"jsonrpc":"2.0","id":1,"result":{"ok":true}}'), { ok: true, result: { ok: true } });
  assert.equal(readReply('{"jsonrpc":"2.0","id":1,"error":{"message":"boom"}}').ok, false);
  assert.match(String(readReply('{"jsonrpc":"2.0","id":1,"error":{"message":"boom"}}').error), /boom/);
  const refused = readReply('{"jsonrpc":"2.0","id":1,"result":{"isError":true,"content":[{"type":"text","text":"no page"}]}}');
  assert.equal(refused.ok, false);
  assert.match(String(refused.error), /no page/);
  assert.equal(readReply('not json').ok, false);
});

test('a bridge that is up but unlinked fails at once instead of burning the whole budget', async () => {
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ ok: true, linked: false }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  process.env.NAVEGO_BRIDGE_PORT = String(port);
  const started = Date.now();
  const state = await ensureBridge(30000);
  const elapsed = Date.now() - started;
  delete process.env.NAVEGO_BRIDGE_PORT;
  await new Promise<void>((resolve) => server.close(() => resolve()));
  assert.equal(state, 'unlinked');
  assert.ok(elapsed < 2000, `unlinked bridge answered in ${elapsed} ms`);
});

test('the shell sees the tool answer, not the protocol envelope', () => {
  const wrapped = { content: [{ type: 'text', text: '{"ok":true,"tabs":2}' }] };
  assert.deepEqual(plainResult(wrapped), { ok: true, tabs: 2 });
  const picture = { content: [{ type: 'image', data: 'AAAA', mimeType: 'image/jpeg' }, { type: 'text', text: '{"ok":true}' }] };
  assert.deepEqual(plainResult(picture), { value: { ok: true }, images: [{ mimeType: 'image/jpeg', base64Chars: 4 }] });
  assert.deepEqual(plainResult({ plain: true }), { plain: true });
});