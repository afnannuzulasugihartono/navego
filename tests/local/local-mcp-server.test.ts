// @last-edited: 2026-10-25 UTC+7.
// @title: local-mcp-server — the stdio MCP surface, driven against a fake browser rather than a process.
// @state: 8 locks; the protocol handshake, the advertised tools, and the ways a call can fail.
// @dependencies: node:test, strict, ../local/mcp-server.js.

// THIS FILE EXISTS

// The driver runs in a process with no stdio contract, which makes it unusable by anything that speaks MCP.
// This file is that contract, and it is the difference between "works on the machine it was written on" and "npx navego-local".

// the server is built around a plain function.
// A stdio server that only runs as a process cannot be tested without spawning one, and a test that spawns a real browser is a test that fails on someone else's machine.
// handle() takes a request and a context and returns a response, so every rule below is checked against a fake driver, and the stdio wrapper stays thin enough to be obvious.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMcpServer, TOOLS } from '../../local/mcp-server.js';
import { unwrap } from '../helpers/wire.ts';

// The fake records calls instead of driving a browser; it stands in for the real one at the wire boundary, so the cast lives here and nowhere else.

import type { Driver } from '../../local/types.js';
import type { McpContext } from '../../local/mcp-server.js';

const serpFixture = JSON.parse(
  fs.readFileSync(new URL('../fixtures/bing-serp-page1.json', import.meta.url), 'utf8')
);

// THE FAILURE IS READ FROM THE ANSWER.
// A refused tool answers the way the hosted wire answers: the call came back and it says what failed, so the message is read from the answer rather than from a protocol frame.

type DriverCall = [string, ...unknown[]];

import type { McpFrame } from '../helpers/wire.ts';

const failureOf = (res: McpFrame | undefined): string => {
  const text = res?.result?.content?.[0]?.text ?? '';
  try {
    return String(JSON.parse(text).error?.message ?? '');
  } catch {
    return text;
  }
};

// every method here is async.
// The real driver is async on every call, and a synchronous fake made the server's missing await invisible: it serialised a promise as {} and the lock still passed.
// A fake that is shaped like the thing it stands in for is the only kind that can catch a bug in the real one.

function fakeDriver() {
  const calls: DriverCall[] = [];
  return {
    calls,
    tabs: async () => [{ id: 't1', url: 'https://docs.google.com/', title: 'Docs' }],
    windowState: async () => ({ platform: 'win32', foreground: '', windows: [] as string[], minimized: [] as string[], focused: false, why: '' }),
    open: async (url: string) => { calls.push(['open', url]); return { id: 't2', url, title: '' }; },
    close: async (tabId: string) => { calls.push(['close', tabId]); return { id: tabId, closed: true }; },
    read: async () => ({ url: 'https://docs.google.com/document/d/1', title: 'Paper', text: 'canvas text' }),
    find: async () => [{ ref: 'r1', text: 'Click to add title', x: 482, y: 396 }],
    click: async (x: number, y: number, handle: unknown = null) => { calls.push(['click', x, y, handle]); return { x, y, handle }; },
    hover: async (x: number, y: number) => { calls.push(['hover', x, y]); return { x, y }; },
    clickRow: async (role: string, name: string) => { calls.push(['clickRow', role, name]); return { role, name, x: 1, y: 2 }; },
    key: async (name: string, mods?: string[]) => { calls.push(['key', name, mods]); return { key: name }; },
    type: async (text: string) => { calls.push(['type', text]); return { chars: text.length }; },
    keys: async (events: unknown[]) => { calls.push(['keys', events]); return { events: events.length }; },
    settle: async (options: unknown) => { calls.push(['settle', options]); return { waitedMs: 1, why: 'quiet' }; },
    waitForText: async (text: string, options?: unknown) => {
      calls.push(['waitForText', text, options]);
      return { url: 'https://docs.google.com/document/d/1', title: 'Paper', text: `the ${text} is here` };
    },
    snapshot: async () => [{ role: 'menuitem', name: 'Insert', x: 204, y: 46 }],
    pageState: async () => ({ url: 'https://docs.google.com/document/d/1', title: 'Paper', textChars: 11, focus: null }),
    caretLine: async () => ({ line: 'Kajian pustaka mencakup', caretMoved: true, caretRestored: true }),
    capture: async (opts: unknown) => { calls.push(['capture', opts]); return 'BASE64JPEG'; },
    navigate: async (url: string) => { calls.push(['navigate', url]); return { url, waited: true }; },
    ensureFront: async (opts: unknown) => {
      calls.push(['ensureFront', opts]);
      return { window: 'the page hears input', checked: 'page' };
    },
    captureSized: async (opts: unknown) => {
      calls.push(['capture', opts]);
      return {
        data: 'BASE64JPEG',
        viewport: { width: 1186, height: 670 },
        dpr: 1.25,
        image: { width: 1483, height: 838 },
        note: 'image pixels are css pixels times 1.25'
      };
    },
  };
}

// THE TEST SERVER GETS A LEASE OF ITS OWN.
// The real lease lives in the bridge, and binding a bridge from a unit test would ask this machine's browser for a table it does not have.
// The table itself is proven over HTTP in tests/local/local-bridge.test.ts; here a lease that grants is enough, because what is under test is what the server does with the answer.

const openLease = () => {
  const claims: DriverCall[] = [];
  return {
    claims,
    claim: async (tabId: string | number, owner: string, ttlMs?: number) => {
      claims.push([String(tabId), owner, ttlMs]);
      return { granted: true, holder: { owner, expiresAt: Date.now() + (ttlMs ?? 60000) } };
    },
    release: async (tabId: string | number, owner: string) => {
      claims.push(['release', String(tabId), owner]);
      return true;
    }
  };
};

// THE SEARCH SESSION IS A SECOND FAKE.
// search opens its own tab through the fallback driver and then drives a fresh named session on it; the session is the only thing that can evaluate the SERP expression, so the fake carries exactly navigate and evaluate.

function fakeSearchSession(calls: DriverCall[]) {
  let evaluation = 0;
  return {
    navigate: async (url: string) => { calls.push(['navigate', url]); return { url, waited: true }; },
    evaluate: async () => {
      evaluation += 1;
      if (evaluation === 1) {
        return { ...serpFixture, url: 'https://www.bing.com/search?q=navego%20mcp', title: 'navego mcp - Search' };
      }
      return {
        text: 'another result\nexample.org\nhttps://example.org › deep-dive\nExample Deep Dive\n\nA synthetic second page for the parser.\n',
        url: 'https://www.bing.com/search?q=navego%20mcp&first=11',
        title: 'navego mcp - Search',
        links: [
          { href: 'https://example.org/deep-dive', text: 'example.org https://example.org › deep-dive' },
          { href: 'https://example.org/deep-dive', text: 'Example Deep Dive' }
        ]
      };
    },
    pageState: async () => {
      const opened = [...calls].reverse().find((call) => call[0] === 'open');
      return { url: opened ? opened[1] : 'https://docs.google.com/document/d/1', title: 'Sheets', textChars: 2954, focus: null };
    },
    snapshot: async () => [{ role: 'menuitem', name: 'Sheet', x: 1, y: 1 }],
    close: () => { calls.push(['session-close']); },
  };
}

const toolByName = (name: string) => {
  const found = TOOLS.find((tool) => tool.name === name);
  assert.ok(found, `the ${name} tool is advertised`);
  return found;
};

type OpenLease = ReturnType<typeof openLease>;
const ctx = (driver: any = fakeDriver(), lease: OpenLease = openLease()): McpContext & { driver: Driver & { calls: DriverCall[] }; lease: OpenLease } => ({
  driver: driver as unknown as Driver & { calls: DriverCall[] },
  browsers: [{ id: 'chrome', binary: 'C:/chrome.exe' }],
  port: 9450,
  lease,
  open: async () => fakeSearchSession(driver.calls) as unknown as Driver
});

// The /health fake the two status tests share: one bridge, one health payload, one port, always closed.

const withHealthBridge = async (health: Record<string, unknown>, fn: (port: number) => Promise<unknown>): Promise<unknown> => {
  const http = await import('node:http');
  const bridge = http.createServer((req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => {
    if (req.url === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(health)); return; }
    res.writeHead(404); res.end();
  });
  await new Promise<void>((resolve) => bridge.listen(0, '127.0.0.1', () => resolve()));
  const address = bridge.address();
  if (address === null || typeof address === 'string') throw new Error('the fake bridge did not bind a port');
  const ephemeral = address.port;
  try {
    return await fn(ephemeral);
  } finally {
    await new Promise((resolve) => bridge.close(resolve));
  }
};

// The document-job papers share one skeleton; only the graph blocks differ.

const insertMenuPaper = (graphs?: Array<Record<string, unknown>>) => ({
  title: 'Menu inventory',
  sections: [{
    heading: 'Insert menu',
    tables: [{ headers: ['Item', 'Shortcut'], rows: [['Image', 'Ctrl+Alt+I'], ['Table', '']] }],
    ...(graphs ? { graphs } : {})
  }]
});

test('initialize answers with a protocol version and who this server is', async () => {
  const server = createMcpServer(ctx());
  const res = await server.handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });

  assert.equal(res?.jsonrpc, '2.0');
  assert.equal(res?.id, 1);
  assert.ok(unwrap(res).protocolVersion);
  assert.match(unwrap(res).serverInfo.name, /navego/);
});

test('every advertised tool carries a schema, or a client cannot call it', async () => {
  const server = createMcpServer(ctx());
  const res = await server.handle({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });

  assert.ok(unwrap(res).tools.length > 0);
  for (const tool of unwrap(res).tools) {
    assert.equal(typeof tool.name, 'string');
    assert.equal(tool.inputSchema.type, 'object');
    assert.ok(tool.description, `${tool.name} has no description`);
  }
});

test('the surface covers what the driver can actually do', async () => {
  const server = createMcpServer(ctx());
  const result = unwrap(await server.handle({ jsonrpc: '2.0', id: 3, method: 'tools/list', params: {} }));
  const names = result.tools.map((t: { name: string }) => t.name).sort();

  for (const required of ['browser_status', 'browser_open_url', 'browser_close_tab', 'browser_list_tabs', 'browser_read_page', 'browser_search_web', 'browser_find_element', 'browser_click', 'browser_hover', 'browser_press_key', 'browser_type_text', 'browser_scroll', 'browser_wait_until', 'browser_upload_file', 'browser_drop_file', 'browser_intercept_picker', 'browser_download_file', 'browser_screenshot', 'browser_run_steps', 'browser_select_browser', 'browser_read_dialog', 'browser_get_guide', 'browser_list_menu', 'delivery_plan', 'delivery_record', 'artifact_build', 'browser_check_gate', 'browser_login', 'browser_solve_captcha', 'wallet_pair_device', 'wallet_get_balance', 'wallet_get_price', 'wallet_add_funds', 'wallet_hold_price', 'wallet_charge', 'wallet_refund']) {
    assert.ok(names.includes(required), `missing ${required}`);
  }
});

// THE PORT IS A NUMBER AND NOT A PROMISE.
// The entry point hands the server a function that answers the port per call, because the pipe is chosen per call.
// The status answer used to hand that promise straight to the caller, and JSON turned it into an empty object, so an agent asking "where am I" was told nothing at all - and the answer that names the road is the one an agent reads first.

test('status carries the meter of every linked device', async () => {
  const health = {
    ok: true, linked: true, queued: 0, waiting: 0, meterRefusal: null,
    devices: [
      { slot: 1, id: 'dev-a', instanceId: 'inst-a', deviceName: 'navego-a', extensionVersion: '1.6.35', connectedAt: 1, meter: { plan: 'plan.usd-17', allowance: 500, dailyQuota: 5000, sent: 2, usedToday: 300, remaining: 4700 } },
      { slot: 2, id: 'dev-b', instanceId: 'inst-b', deviceName: 'navego-b', extensionVersion: '1.6.35', connectedAt: 2, meter: { plan: 'plan.usd-17', allowance: 500, dailyQuota: 5000, sent: 0, usedToday: 5000, remaining: 0 } }
    ]
  };
  await withHealthBridge(health, async (ephemeral) => {
    const server = createMcpServer({ ...ctx(), port: async () => ephemeral });
    const res = await server.handle({ jsonrpc: '2.0', id: 91, method: 'tools/call', params: { name: 'browser_status', arguments: {} } });
    const payload = JSON.parse(unwrap(res).content[0].text);
    const now = new Date();
    const expectedReset = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)).toISOString();
    const byName = Object.fromEntries(payload.devices.map((d: { name: string }) => [d.name, d]));
    assert.equal(byName['navego-a'].plan.plan, 'plan.usd-17');
    assert.equal(byName['navego-a'].plan.remaining, 4700);
    assert.equal(byName['navego-a'].plan.dailyQuota, 5000);
    assert.equal(byName['navego-a'].plan.resetsAt, expectedReset);
    assert.ok(byName['navego-a'].plan.resetsAt.endsWith('00:00:00.000Z'), 'the reset is the UTC midnight after this one, not a local wall clock');
    assert.equal(byName['navego-b'].plan.remaining, 0);
    assert.equal(payload.planExhausted, true);
    assert.deepEqual(payload.planExhaustedDevices, ['navego-b']);
  });
});

test('status stays quiet when every linked device has headroom', async () => {
  const usedToday = 206;
  const health = {
    ok: true, linked: true, queued: 0, waiting: 0, meterRefusal: null,
    devices: [
      { slot: 1, id: 'dev-a', instanceId: 'inst-a', deviceName: 'navego-a', extensionVersion: '1.6.35', connectedAt: 1, meter: { plan: 'plan.usd-17', allowance: 500, dailyQuota: 5000, sent: 0, usedToday, remaining: 4794 } }
    ]
  };
  await withHealthBridge(health, async (ephemeral) => {
    const server = createMcpServer({ ...ctx(), port: async () => ephemeral });
    const res = await server.handle({ jsonrpc: '2.0', id: 92, method: 'tools/call', params: { name: 'browser_status', arguments: {} } });
    const payload = JSON.parse(unwrap(res).content[0].text);
    assert.equal(payload.planExhausted, undefined, 'no device at zero means no exhaustion claim');
    assert.equal(payload.planExhaustedDevices, undefined);
    assert.equal(payload.devices[0].plan.remaining, 4794);
  });
});

test('status names the port the drive is on', async () => {
  const server = createMcpServer({ ...ctx(), port: async () => 9451 });
  const res = await server.handle({
    jsonrpc: '2.0', id: 9, method: 'tools/call',
    params: { name: 'browser_status', arguments: {} }
  });
  const payload = JSON.parse(unwrap(res).content[0].text);
  assert.equal(payload.port, 9451);
});

// THIS ONE IS DRIVEN WITHOUT A BROWSER.
// A report that needs the browser open fails exactly when a bookkeeper wants it: at month end, on a laptop with no tab.
// The tool answers from the file, so the test proves the server does not reach for a driver it does not need.

test('report turns an exported sheet into a checked report without a browser', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'opera-report-tool-'));
  const source = path.join(dir, 'penjualan-2026-09.csv');
  fs.writeFileSync(source, 'Tanggal,Kategori,Penjualan\r\n2026-09-01,Retail,1250000\r\n2026-09-02,Grosir,2000000\r\n');
  try {
    const server = createMcpServer(ctx());
    const res = await server.handle({
      jsonrpc: '2.0', id: 7, method: 'tools/call',
      params: {
        name: 'artifact_build',
        arguments: {
          source,
          client: 'Toko Sinar Jaya',
          title: 'Laporan Penjualan',
          period: '2026-09',
          periodColumn: 'Tanggal',
          groupBy: 'Kategori',
          valueColumn: 'Penjualan'
        }
      }
    });
    assert.equal(unwrap(res).isError, undefined);
    const payload = JSON.parse(unwrap(res).content[0].text);
    assert.equal(payload.verified.ok, true);
    assert.equal(payload.report.figures.find((figure: { id: string }) => figure.id === 'total').cents, 325000000);
    assert.ok(fs.existsSync(payload.out), 'the report file is written beside the source');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('doc turns a JSON paper into a checked Word file and its plan in one call', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'opera-document-tool-'));
  const source = path.join(dir, 'paper.json');
  fs.writeFileSync(source, JSON.stringify(insertMenuPaper([{
    kind: 'count',
    title: 'Items',
    source: { table: 0, labelColumn: 'Item', aggregate: 'count' },
    data: [{ label: 'Image', value: 1 }, { label: 'Table', value: 1 }]
  }])));
  try {
    const server = createMcpServer(ctx());
    const res = await server.handle({
      jsonrpc: '2.0', id: 71, method: 'tools/call',
      params: {
        name: 'artifact_build',
        arguments: { source, target: 'docx' }
      }
    });
    assert.equal(unwrap(res).isError, undefined);
    const payload = JSON.parse(unwrap(res).content[0].text);
    assert.equal(payload.verified.ok, true);
    assert.ok(fs.existsSync(payload.plan), 'the checked plan path is answered');
    const plan = JSON.parse(fs.readFileSync(payload.plan, 'utf8'));
    assert.deepEqual(plan.document.figures[0].source.rows, [0, 1]);
    assert.ok(fs.existsSync(payload.out), 'the Word file is written beside the source');
    assert.ok(Number(payload.bytes) > 0, 'the Word file carries bytes, not an empty file');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('doc refuses a graph with no source and writes nothing', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'opera-document-invalid-'));
  const source = path.join(dir, 'bad.json');
  fs.writeFileSync(source, JSON.stringify(insertMenuPaper([{
    kind: 'count',
    title: 'Items',
    data: [{ label: 'Image', value: 1 }, { label: 'Table', value: 1 }]
  }])));
  try {
    const server = createMcpServer(ctx());
    const res = await server.handle({
      jsonrpc: '2.0', id: 72, method: 'tools/call',
      params: {
        name: 'artifact_build',
        arguments: { source, target: 'docx' }
      }
    });
    assert.ok(unwrap(res)?.isError, 'an invalid paper is a refusal that answers, not a crash');
    assert.match(failureOf(res), /source/);
    assert.ok(!fs.existsSync(path.join(dir, 'bad.document.json')), 'no plan is written for an invalid paper');
    assert.ok(!fs.existsSync(path.join(dir, 'bad.docx')), 'no Word file is written for an invalid paper');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// THE CAPTURE SAYS WHAT IT CANNOT DO.
// Measured live on a Google Doc: fullPage answered 2000x937 pixels for an 18-page document - one viewport, not the page - while its own note claimed the whole document.
// An agent that reads that note plans a one-shot review of a thesis and gets a screenshot of page one.
// The description states the boundary so the plan is paging, not hoping.

test('the capture says fullPage stops at the viewport on canvas pages', () => {
  const capture = toolByName('browser_screenshot');
  assert.ok(capture, 'the browser_screenshot tool is advertised');

  assert.match(capture.description, /canvas/i);
  assert.match(capture.description, /viewport/i);
});

test('type says where the proof lives when its own placement check cannot see it', () => {
  const type = toolByName('browser_type_text');

  assert.match(type.description, /placed/);
  assert.match(type.description, /read\(\)/);
});

// THE TYPE-WITH-ATEND PATH IS DESCRIBED BY WHAT IT SETTLES.
// An agent needs to know it does not land in a table cell — it lands at the end of the document, and it says so.

test('the type description says how atEnd decides it reached the end, and when it cannot know', () => {
  const tool = toolByName('browser_type_text');

  assert.match(tool.description, /atEnd is measured, not assumed/);
  assert.match(tool.description, /found:false/);
  assert.match(tool.description, /table cell/);
  assert.deepEqual(Object.keys(tool.inputSchema.properties).sort(), ['atEnd', 'name', 'role', 'selector', 'tabId', 'targetText', 'text']);
  assert.deepEqual(tool.inputSchema.required, ['text']);
});

// THE SCROLL'S ARGUMENTS ARE FOUR AND NOT ONE.
// An agent knows three different things - how far to move, that it wants the end, and the thing it wants to see - and merging them into one string argument would make every one of them a guess about which form was meant.
// Four optional arguments, each unambiguous.

// THE COMPUTED READ IS DESCRIBED BY WHAT IT ANSWERS.
// An agent reads a tool description to decide whether a call can settle a question, so the description names the questions it settles - a button that turned blue, a modal that opened, text past the viewport - rather than the properties it returns.

test('browser_type_text atEnd=true reaches the driver as one call with the text intact', async () => {
  const c = ctx();
  const server = createMcpServer(c);
  c.driver.append = async (text: unknown) => { c.driver.calls.push(['append', text]); return { chars: String(text).length, landed: true, atEnd: true, placed: { found: true, index: 9 } }; };

  const res = await server.handle({
    jsonrpc: '2.0', id: 97, method: 'tools/call',
    params: { name: 'browser_type_text', arguments: { text: 'one more line', atEnd: true } }
  });

  assert.deepEqual(c.driver.calls.filter(([name]) => name === 'append'), [['append', 'one more line']]);
  assert.match(unwrap(res).content[0].text, /"atEnd":\s*true/);
});

test('scroll takes pixels, the end, a target text or a selector, and nothing is required', () => {
  const scroll = toolByName('browser_scroll');

  assert.deepEqual(Object.keys(scroll.inputSchema.properties).sort(), ['end', 'selector', 'tabId', 'text', 'y']);
  assert.equal(scroll.inputSchema.required, undefined, 'a scroll needs no argument to be refused: it must be answerable either way');
  assert.match(scroll.description, /which scroll container moved/);
  assert.match(scroll.description, /travelPx/);
  assert.match(scroll.description, /no answer at all/, 'and it carries the measured reason the wheel road is not used');
});

test('scroll reaches the driver with the arguments it was given', async () => {
  const c = ctx();
  const server = createMcpServer(c);
  c.driver.scroll = async (options) => {
    c.driver.calls.push(['scroll', options]);
    return {
      movedPx: 1400,
      from: { x: 0, y: 0 },
      to: { x: 0, y: 1400 },
      atEnd: false,
      root: 'document',
      target: { found: false, visible: false, y: 0, text: '' },
      why: ''
    };
  };

  const res = await server.handle({
    jsonrpc: '2.0', id: 98, method: 'tools/call',
    params: { name: 'browser_scroll', arguments: { y: 1400 } }
  });

  assert.deepEqual(c.driver.calls.filter(([name]) => name === 'scroll'), [['scroll', { y: 1400, end: false, text: undefined, selector: undefined }]]);
  assert.match(unwrap(res).content[0].text, /"movedPx":\s*1400/);
});

test('a stream reaches the driver as one call with its events intact via browser_run_steps', async () => {
  const c = ctx();
  const server = createMcpServer(c);
  const events = [{ key: '1', modifiers: ['Control', 'Alt'] }, { text: 'Hi' }];
  const res = await server.handle({
    jsonrpc: '2.0', id: 9, method: 'tools/call',
    params: { name: 'browser_run_steps', arguments: { steps: [{ action: 'stream', events }] } }
  });

  assert.match(unwrap(res).content[0].text, /"completedSteps":\s*1/);
  assert.deepEqual(c.driver.calls.filter(([name]) => !['ensureFront', 'settle'].includes(name)), [['keys', events]]);
});

test('a call runs the tool and returns its result as text content', async () => {
  const c = ctx();
  const server = createMcpServer(c);
  const res = await server.handle({
    jsonrpc: '2.0', id: 4, method: 'tools/call',
    params: { name: 'browser_open_url', arguments: { url: 'https://sheets.google.com/' } }
  });

  assert.ok(unwrap(res).content[0].text.includes('sheets.google.com'));
  assert.deepEqual(c.driver.calls[0], ['open', 'https://sheets.google.com/']);
});

test('browser_find_element row-less returns every row of that role as readable text', async () => {
  const server = createMcpServer(ctx());
  const res = await server.handle({
    jsonrpc: '2.0', id: 10, method: 'tools/call',
    params: { name: 'browser_find_element', arguments: { role: 'menuitem' } }
  });

  assert.match(unwrap(res).content[0].text, /Insert/);
  assert.match(unwrap(res).content[0].text, /204/);
});

  // THE CAPTURE SAYS WHAT SPACE IT IS IN.
  // Measured live by resizing the window: viewport 1144x714 -> 1186x670, capture 1430x963 -> 1483x838, scale steady at 1.25.
  // An agent handed a picture and nothing else divides by eye and clicks the wrong thing while every answer says the click landed.

// AN INPUT ACTION BRINGS ITS OWN WINDOW.
// Measured live on this product's own author, repeatedly: with the browser behind another window, clicks and typing went nowhere, Google Docs took the keys and dropped them, and every answer said the click was delivered.
// Asking the human to press a key in the middle of a drive is the one thing this product promised not to need - so the check happens where the action happens, and every input answer says which of the two things happened.

test('an input action brings the window forward and says so', async () => {
  const c = ctx();
  const server = createMcpServer(c);

  const res = await server.handle({
    jsonrpc: '2.0', id: 81, method: 'tools/call',
    params: { name: 'browser_click', arguments: { x: 100, y: 200 } }
  });

  assert.ok(c.driver.calls.some(([name]) => name === 'ensureFront'), 'the click asked about the window first');
  const out = JSON.parse(unwrap(res).content[0].text);
  assert.equal(out.window, 'the page hears input', 'and the answer says what it found');
});

// A DEAF PAGE IS A FAILURE AND NOT AN ANSWER.
// Measured live on this machine: two windows can carry the same page title, so the one that comes forward is not always the one holding the tab.
// The guard confirms the page hears input after a restore; when it does not, a keystroke sent anyway disappears without a word, which is the one failure this product must never report as success.

test('an input action is refused when the window came forward but the page is still deaf', async () => {
  const c = ctx();
  c.driver.ensureFront = async () => ({
    window: 'brought Paper - Google Chrome back from the taskbar, but the page still cannot hear input',
    checked: 'machine',
    focused: false,
    blocked: true
  });
  const server = createMcpServer(c);

  const res = await server.handle({
    jsonrpc: '2.0', id: 97, method: 'tools/call',
    params: { name: 'browser_type_text', arguments: { text: 'hello' } }
  });

  assert.match(failureOf(res), /refused: brought Paper - Google Chrome back from the taskbar, but the page still cannot hear input/);
  assert.match(failureOf(res), /Nothing was sent/);
  assert.ok(!c.driver.calls.some(([name]) => name === 'browser_type_text'), 'and not one character was typed into a window that cannot hear it');
});

test('a read pays nothing for the window, because it changes nothing about it', async () => {
  const c = ctx();
  const server = createMcpServer(c);

  await server.handle({
    jsonrpc: '2.0', id: 82, method: 'tools/call',
    params: { name: 'browser_read_page', arguments: {} }
  });

  assert.ok(!c.driver.calls.some(([name]) => name === 'ensureFront'), 'reading does not steal the human attention');
});

// THESE CLAIMS EXIST.
// Measured live on this machine: status answered focused true with Brave in front while the drive was on a Chrome tab, because the answer asked "is any browser in front" and the machine had three browsers on it.
// An agent that reads that never learns the window it is driving is somewhere else, so the answer now names the browser in front and means "ours" by the titles of the tabs we actually drive.

const statusCtx = (foreground: string, titles: string[]) => {
  const driver = fakeDriver();
  driver.windowState = async () => ({ platform: 'win32', foreground, windows: [foreground, 'Paper - Google Chrome'], minimized: [], focused: false, why: '' });
  driver.tabs = async () => titles.map((title, index) => ({ id: `t${index}`, url: `https://docs.google.com/${index}`, title }));
  return { driver, browsers: [{ id: 'chrome', name: 'Google Chrome' }, { id: 'brave', name: 'Brave' }], port: 9450 };
};

const statusOf = async (context: any) => {
  const server = createMcpServer(context);
  const res = await server.handle({ jsonrpc: '2.0', id: 90, method: 'tools/call', params: { name: 'browser_status', arguments: {} } });
  return JSON.parse(unwrap(res).content[0].text).window;
};

test('another browser in front is not our window, and the answer says which one it is', async () => {
  const window = await statusOf(statusCtx('syarat franchise gacoan - Brave', ['Untitled document - Google Docs']));

  assert.equal(window.focused, false, 'a browser we are not driving does not count');
  assert.equal(window.browser, 'Brave', 'and the answer names it instead of saying yes');
  assert.match(window.why, /Brave is in front/);
  assert.equal(window.title, '', 'a window that is not ours names no title');
});

test('the window holding the tab we are driving is the one that counts', async () => {
  const window = await statusOf(statusCtx('Untitled document - Google Docs - Google Chrome', ['Untitled document - Google Docs']));

  assert.equal(window.focused, true);
  assert.equal(window.browser, 'Google Chrome');
  assert.equal(window.title, 'Untitled document - Google Docs - Google Chrome');
  assert.equal(window.why, '', 'a window that is ours has nothing left to explain');
});

test('an application that is not a browser says what is in front instead of guessing', async () => {
  const window = await statusOf(statusCtx('Project 1 - Visual Studio Code', ['Untitled document - Google Docs']));

  assert.equal(window.focused, false);
  assert.equal(window.browser, '', 'there is no browser to name');
  assert.match(window.why, /another window is in front/);
});

// THESE CLAIMS EXIST.
// An agent holds an eight-digit id it copied from a list and cannot read it back off anything; it can read a title.
// So a tab may be named, an answer says which tab that turned out to be, and a name that fits two tabs is refused with both - because typing into the wrong document while saying nothing is the worst thing this product can do.

const namedCtx = (tabs: Array<{ id: string; url: string; title: string }>) => {
  const driver = fakeDriver();
  driver.tabs = async () => tabs;
  return {
    driver: driver as unknown as Driver & { calls: DriverCall[] },
    browsers: [{ id: 'chrome', name: 'Google Chrome' }],
    port: 9450,
    resolveTab: async () => [...tabs.map((page) => page.id), 't2'],
    open: async () => driver as unknown as Driver,
    lease: openLease()
  };
};

const PAGES = [
  { id: '111', url: 'https://navego.pages.dev/beranda', title: 'Navego' },
  { id: '222', url: 'https://docs.google.com/document/d/one', title: 'Thesis - Google Docs' },
  { id: '333', url: 'https://docs.google.com/document/d/two', title: 'Notes - Google Docs' }
];

const clickOn = async (context: ReturnType<typeof namedCtx>, tabId?: string) => {
  const server = createMcpServer(context);
  const res = await server.handle({
    jsonrpc: '2.0', id: 95, method: 'tools/call',
    params: { name: 'browser_click', arguments: { tabId, x: 10, y: 20 } }
  });
  if (unwrap(res)?.isError) return { failed: failureOf(res) };
  return JSON.parse(unwrap(res).content[0].text);
};

test('a tab named by its title is found, and the answer says which tab it was', async () => {
  const c = namedCtx(PAGES);

  const out = await clickOn(c, 'Thesis');

  assert.deepEqual(out.tab, { id: '222', title: 'Thesis - Google Docs', named: true });
  assert.ok(c.driver.calls.some(([name]) => name === 'ensureFront'), 'and the click went through the window check with that tab in hand');
});

test('a tab named by part of its address is found too, because urls are what a list shows', async () => {
  const c = namedCtx(PAGES);

  const out = await clickOn(c, 'document/d/two');

  assert.equal(out.tab.id, '333');
});

test('a name that fits two tabs is refused with both, rather than one of them', async () => {
  const c = namedCtx(PAGES);

  const out = await clickOn(c, 'Google Docs');

  assert.match(out.failed, /"Google Docs" is 2 tabs: 222 Thesis - Google Docs \| 333 Notes - Google Docs/);
  assert.match(out.failed, /Name it more closely, or use its id/);
  assert.ok(!c.driver.calls.some(([name]) => name === 'browser_click'), 'and nothing was clicked in either of them');
});

test('a number that is not a tab fails as a number, because a wrong id is not a name', async () => {
  const c = namedCtx(PAGES);

  const out = await clickOn(c, '999');

  assert.match(out.failed, /No page target 999\. Open pages: 111 \| 222 \| 333/);
});

test('a number that is a tab is used as itself and says nothing about names', async () => {
  const c = namedCtx(PAGES);

  const out = await clickOn(c, '333');

  assert.deepEqual(out.tab, { id: '333', title: 'Notes - Google Docs', named: false });
});

// THE WINDOW MATCH HAS TO BE THE TAB'S TITLE, AS A STRING.
// The guard turns the match into text to pick a window off the taskbar, and a promise sent as the match becomes "[object Promise]" - so a minimized browser is never brought back and the drive types into nothing while the answer says the window was checked.
// Measured live on this machine through the MCP surface: the guard received a promise, which is why the taskbar path only ever worked when a person named the window by hand.

test('a tab known by its id still names its window to the guard', async () => {
  const c = namedCtx(PAGES);

  await clickOn(c, '333');

  const front = c.driver.calls.find(([name]) => name === 'ensureFront');
  assert.ok(front, 'an ensureFront call happened');
  assert.deepEqual(front[1], { match: 'Notes - Google Docs' }, 'the title travels as text, not as a promise');
});

test('a tab named by its title names the same window', async () => {
  const c = namedCtx(PAGES);

  await clickOn(c, 'Thesis');

  const front = c.driver.calls.find(([name]) => name === 'ensureFront');
  assert.ok(front, 'an ensureFront call happened');
  assert.deepEqual(front[1], { match: 'Thesis - Google Docs' });
});

test('a call that names no tab names the window the driver is attached to', async () => {
  const c = namedCtx(PAGES);

  await clickOn(c, undefined);

  const front = c.driver.calls.find(([name]) => name === 'ensureFront');
  assert.ok(front, 'an ensureFront call happened');
  assert.deepEqual(front[1], { match: 'Paper' }, 'the page the driver is on is the one its window carries');
});

// A PARSE OF A NAMED TAB OPENS A NEW TAB ANYWAY.
// The tool's contract is that a drive never navigates a tab that is already open, so nobody who hands a tabId can lose the page they were reading to a silent move.
// A caller who passes tabId anyway does not get the silent navigation either - browser_open_url never moves an existing tab.

test('goto with a named tab opens a new tab and never navigates the one it names', async () => {
  const c = namedCtx(PAGES);
  const server = createMcpServer(c);

  const res = await server.handle({
    jsonrpc: '2.0', id: 96, method: 'tools/call',
    params: { name: 'browser_open_url', arguments: { tabId: '333', url: 'https://example.com/beranda' } }
  });

  const out = JSON.parse(unwrap(res).content[0].text);
  assert.deepEqual(c.driver.calls.filter(([name]) => name === 'open'), [['open', 'https://example.com/beranda']]);
  assert.ok(!c.driver.calls.some(([name]) => name === 'navigate'), 'an already-open tab is never navigated');
  assert.equal(out.action.url, 'https://example.com/beranda');
});

test('a capture comes back as image content a model can see, not base64 text', async () => {
  const server = createMcpServer(ctx());
  const res = await server.handle({
    jsonrpc: '2.0', id: 11, method: 'tools/call',
    params: { name: 'browser_screenshot', arguments: {} }
  });

  assert.deepEqual(unwrap(res).content[0], { type: 'image', data: 'BASE64JPEG', mimeType: 'image/jpeg' });
  const geometry = JSON.parse(unwrap(res).content.at(-1).text);
  assert.equal(typeof geometry.elapsedMs, 'number', 'the answer carries the cost of the call');
  assert.deepEqual(geometry.viewport, { width: 1186, height: 670 });
  assert.equal(geometry.dpr, 1.25);
  assert.deepEqual(geometry.image, { width: 1483, height: 838 });
});

test('a full-page capture reaches the driver as a flag, not a second tool', async () => {
  const c = ctx();
  const server = createMcpServer(c);
  const res = await server.handle({
    jsonrpc: '2.0', id: 12, method: 'tools/call',
    params: { name: 'browser_screenshot', arguments: { fullPage: true } }
  });

  assert.deepEqual(c.driver.calls[0], ['capture', { fullPage: true }]);
  assert.deepEqual(unwrap(res).content[0], { type: 'image', data: 'BASE64JPEG', mimeType: 'image/jpeg' });
  const geometry = JSON.parse(unwrap(res).content.at(-1).text);
  assert.equal(typeof geometry.elapsedMs, 'number', 'the answer carries the cost of the call');
});

test('a row click by role and name resolves and clicks in one call', async () => {
  const c = ctx();
  const server = createMcpServer(c);
  const res = await server.handle({
    jsonrpc: '2.0', id: 12, method: 'tools/call',
    params: { name: 'browser_click', arguments: { role: 'menuitem', name: 'Insert' } }
  });

  assert.match(unwrap(res).content[0].text, /Insert/);
  assert.deepEqual(c.driver.calls.filter(([name]) => !['ensureFront', 'settle'].includes(name)), [['clickRow', 'menuitem', 'Insert']]);
});

test('a hover reaches the driver without pressing anything', async () => {
  const c = ctx();
  const server = createMcpServer(c);
  const res = await server.handle({
    jsonrpc: '2.0', id: 13, method: 'tools/call',
    params: { name: 'browser_hover', arguments: { x: 10, y: 20 } }
  });

  assert.match(unwrap(res).content[0].text, /10/);
  assert.deepEqual(c.driver.calls.filter(([name]) => !['ensureFront', 'settle'].includes(name)), [['hover', 10, 20]]);
});

test('closing a tab drives the browser and drops the cached session', async () => {
  const c = ctx();
  const server = createMcpServer(c);
  const res = await server.handle({
    jsonrpc: '2.0', id: 14, method: 'tools/call',
    params: { name: 'browser_close_tab', arguments: { tabId: 't9' } }
  });

  assert.match(unwrap(res).content[0].text, /t9/);
  assert.deepEqual(c.driver.calls[0], ['close', 't9']);
});

test('closing a tab accepts the numeric id that opening one returned', async () => {
  const c = ctx();
  const server = createMcpServer(c);
  const res = await server.handle({
    jsonrpc: '2.0', id: 15, method: 'tools/call',
    params: { name: 'browser_close_tab', arguments: { tabId: 4242 } }
  });

  assert.equal(unwrap(res)?.isError ?? false, false, failureOf(res));
  assert.equal(c.driver.calls[0]?.[0], 'close');
  assert.equal(String(c.driver.calls[0]?.[1]), '4242');
});

test('an unknown tool is an error, not a crash, because a model will ask for one', async () => {
  const server = createMcpServer(ctx());
  const res = await server.handle({
    jsonrpc: '2.0', id: 5, method: 'tools/call',
    params: { name: 'teleport', arguments: {} }
  });

  assert.ok(unwrap(res)?.isError, 'an unknown tool must answer with a refusal');
  assert.match(failureOf(res), /teleport/);
});

test('a missing required argument is refused before the driver is touched', async () => {
  const c = ctx();
  const server = createMcpServer(c);
  const res = await server.handle({
    jsonrpc: '2.0', id: 6, method: 'tools/call',
    params: { name: 'browser_type_text', arguments: {} }
  });

  assert.ok(unwrap(res)?.isError);
  assert.deepEqual(c.driver.calls, [], 'a refused call must not reach the browser');
});

test('an argument of the wrong type is refused before the driver is touched', async () => {
  const c = ctx();
  const server = createMcpServer(c);
  const res = await server.handle({
    jsonrpc: '2.0', id: 61, method: 'tools/call',
    params: { name: 'browser_type_text', arguments: { text: 5 } }
  });

  assert.ok(unwrap(res)?.isError);
  assert.match(failureOf(res), /browser_type_text\.text must be string - got number 5/);
  assert.deepEqual(c.driver.calls, []);
});

test('an unknown argument and an out-of-range value are refused by name', async () => {
  const c = ctx();
  const server = createMcpServer(c);
  const unknown = await server.handle({
    jsonrpc: '2.0', id: 62, method: 'tools/call',
    params: { name: 'browser_click', arguments: { x: 1, y: 2, tpyo: 3 } }
  });
  const range = await server.handle({
    jsonrpc: '2.0', id: 63, method: 'tools/call',
    params: { name: 'browser_search_web', arguments: { query: 'navego', pages: 9 } }
  });

  assert.match(failureOf(unknown), /browser_click\.tpyo is not an argument this tool declares/);
  assert.match(failureOf(range), /browser_search_web\.pages must be at most 3 - got 9/);
  assert.deepEqual(c.driver.calls, []);
});

test('arguments that are not an object are refused instead of read as empty', async () => {
  const server = createMcpServer(ctx());
  const res = await server.handle({
    jsonrpc: '2.0', id: 64, method: 'tools/call',
    params: { name: 'browser_status', arguments: 'all' }
  });

  assert.ok(unwrap(res)?.isError);
  assert.match(failureOf(res), /browser_status arguments must be a JSON object - got string/);
});

// THIS CLAIM EXISTS.
// An agent that has to ask for the page after every action spends two calls on one decision, and the looking half is the one that costs.
// On the reference implementation roughly thirty per cent of all tool calls were snapshots, nearly all of them right after something the agent had just done.
// Handing the page back with the action makes one decision cost one call — and this fails the moment an action returns something flat, because the model would then be reasoning about a page it cannot see.

test('every action hands back the page it acted on, so looking costs no extra call', async () => {
  const server = createMcpServer(ctx());

  for (const [name, args, url] of [
    ['browser_click', { x: 10, y: 20 }, 'https://docs.google.com/document/d/1'],
    ['browser_click', { role: 'menuitem', name: 'Insert' }, 'https://docs.google.com/document/d/1'],
    ['browser_hover', { x: 30, y: 40 }, 'https://docs.google.com/document/d/1'],
    ['browser_press_key', { key: 'Enter' }, 'https://docs.google.com/document/d/1'],
    ['browser_type_text', { text: 'hi' }, 'https://docs.google.com/document/d/1'],
    ['browser_run_steps', { steps: [{ action: 'stream', events: [{ key: 'a' }] }] }, 'https://docs.google.com/document/d/1'],
    ['browser_open_url', { url: 'https://sheets.google.com/' }, 'https://sheets.google.com/']
  ]) {
    const res = await server.handle({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name, arguments: args } });
    const payload = JSON.parse(unwrap(res).content[0].text);

    assert.ok('action' in payload, `${name} returned no action result`);
    assert.ok(payload.page, `${name} returned no page state with the action`);
    assert.equal(payload.page.url, url, `${name} returned the wrong page state`);
    assert.equal(payload.page.rows, 1, `${name} lost the row count`);
    assert.ok(payload.changed, `${name} returned no change set`);
  }
});

test('an action on a sixty-row page answers in a thousand characters, not five thousand', async () => {
  const c = ctx();
  const rows = Array.from({ length: 60 }, (_, i) => ({
    role: 'button', name: `Row number ${i} with a name`, x: 10, y: 20 + i * 30
  }));
  c.driver.snapshot = async () => rows;
  const server = createMcpServer(c);

  const res = await server.handle({ jsonrpc: '2.0', id: 91, method: 'tools/call', params: { name: 'browser_click', arguments: { x: 1, y: 1 } } });
  const text = unwrap(res).content[0].text;
  const out = JSON.parse(text);

  assert.ok(text.length < 1500, `an action answered with ${text.length} characters`);
  assert.equal(out.page.rows, 60, 'the count still says how much the page holds');
  assert.equal(out.changed.added.length, 8, 'eight rows ride along; the rest are one snapshot away');
  assert.equal(out.changed.baseline, true);
});

test('the page that rides along is smaller than the page you ask for', async () => {
  const asked: any = [];
  const c = ctx();
  c.driver.snapshot = async (limit) => { asked.push(limit); return [{ role: 'button', name: 'b', x: 1, y: 1 }]; };
  const server = createMcpServer(c);

  await server.handle({ jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'browser_click', arguments: { x: 1, y: 1 } } });
  await server.handle({ jsonrpc: '2.0', id: 11, method: 'tools/call', params: { name: 'browser_find_element', arguments: { role: 'menuitem', limit: 120 } } });

  assert.ok(asked[0] < asked[1], `an action asks for fewer rows (${asked[0]}) than a deliberate read (${asked[1]})`);
});

test('a driver that throws becomes an error result, not a dead server', async () => {
  const c = ctx();
  c.driver.read = () => { throw new Error('target closed'); };
  const server = createMcpServer(c);
  const res = await server.handle({
    jsonrpc: '2.0', id: 7, method: 'tools/call',
    params: { name: 'browser_read_page', arguments: {} }
  });

  assert.ok(unwrap(res)?.isError);
  assert.match(failureOf(res), /target closed/);
});

test('a driver that is still pending is awaited, or its result serialises as {}', async () => {
  const server = createMcpServer(ctx());
  const res = await server.handle({
    jsonrpc: '2.0', id: 8, method: 'tools/call',
    params: { name: 'browser_read_page', arguments: {} }
  });

  const text = unwrap(res).content[0].text;
  assert.notEqual(text, '{}', 'a pending driver call was serialised instead of awaited');
  assert.match(text, /Paper/);
});

test('a notification is answered with nothing at all, because JSON-RPC says so', async () => {
  const server = createMcpServer(ctx());
  const res = await server.handle({ jsonrpc: '2.0', method: 'notifications/initialized' });

  assert.equal(res, undefined);
});

// THIS CLAIM EXISTS.
// A Chrome tab id is a number, the tool schema says string, and an agent copies the id straight out of the tab list it was just handed.
// Comparing with === refused the id the product itself printed — so a drive that could see six tabs decided none of them was real.

// THE COVER IS PROVEN WITH A LEASE THAT REFUSES.
// A grant-only lease shows the claim is asked; only a refusal shows the server stops the call instead of driving a tab it was told it cannot have.
// The claim must be asked even when the session is cached: a cached session is a socket, not a permission.

test('a tab another agent holds is refused, with the holder and the expiry named', async () => {
  const c = ctx();
  c.lease = {
    claims: [] as DriverCall[],
    claim: async () => ({ granted: false, holder: { owner: 'agent-b', expiresAt: Date.now() + 5000 } }),
    release: async () => true
  };
  const server = createMcpServer(c);

  const res = await server.handle({
    jsonrpc: '2.0', id: 31, method: 'tools/call',
    params: { name: 'browser_read_page', arguments: { tabId: 't1' } }
  });

  assert.match(failureOf(res), /agent-b/, 'the refusal names who holds the tab');
  assert.match(failureOf(res), /T\d\d:\d\d:\d\d/, 'and until when');
  assert.equal(c.driver.calls.length, 0, 'and nothing was driven on that tab');
});

test('the claim is renewed by every call, and released when the tab is closed', async () => {
  const c = ctx();
  const server = createMcpServer(c);

  await server.handle({ jsonrpc: '2.0', id: 32, method: 'tools/call', params: { name: 'browser_read_page', arguments: { tabId: 't1' } } });
  await server.handle({ jsonrpc: '2.0', id: 33, method: 'tools/call', params: { name: 'browser_read_page', arguments: { tabId: 't1' } } });

  assert.deepEqual(c.lease.claims.map((entry) => entry[0]), ['t1', 't1'], 'each call asks again, which is the renewal');
  assert.ok(c.lease.claims.every((entry) => /^driver-/.test(String(entry[1]))), 'and names this agent, by label and number');
  assert.ok(c.lease.claims.every((entry) => entry[2] === undefined), 'and asks for the default window unless one was configured');

  await server.handle({ jsonrpc: '2.0', id: 34, method: 'tools/call', params: { name: 'browser_close_tab', arguments: { tabId: 't1' } } });
  const lastClaim = c.lease.claims.at(-1);
  assert.ok(lastClaim, 'the close claims a release');
  assert.equal(lastClaim[0], 'release', 'and closing the tab gives it up');
  assert.equal(lastClaim[1], 't1');
});

test('a configured window is the one the claim asks for', async () => {
  const previous = process.env.NAVEGO_LEASE_TTL_MS;
  try {
    process.env.NAVEGO_LEASE_TTL_MS = '1234';
    const c = ctx();
    const server = createMcpServer(c);

    await server.handle({ jsonrpc: '2.0', id: 35, method: 'tools/call', params: { name: 'browser_read_page', arguments: { tabId: 't1' } } });

    const firstClaim = c.lease.claims[0];
    assert.ok(firstClaim, 'a claim was recorded');
    assert.equal(firstClaim[2], 1234, 'the claim carries the configured window');
  } finally {
    if (previous === undefined) delete process.env.NAVEGO_LEASE_TTL_MS;
    else process.env.NAVEGO_LEASE_TTL_MS = previous;
  }
});

test('a tab id is found whether the caller sends a number or a string', async () => {
  for (const tabId of ['1', 1]) {
    const c = ctx();
    c.resolveTab = async () => ['1', '8'];
    c.open = async () => c.driver;
    const server = createMcpServer(c);

    const res = await server.handle({
      jsonrpc: '2.0', id: 12, method: 'tools/call',
      params: { name: 'browser_read_page', arguments: { tabId } }
    });

    assert.ok(unwrap(res), `an id sent as ${typeof tabId} was refused: ${failureOf(res)}`);
  }
});

// A WAIT IS TESTED AGAINST READS, NOT TIME.
// The contract is evidential: the wait ends on the same text a read would show, and a wait that runs out of budget reports instead of failing — found:false with the page as it stands, which is what the next decision needs.
// The clock on a CI runner can step, so the spent budget is proven by the budget handed to the wait primitive, not by wall milliseconds.

test('a wait ends on the same evidence a read would show', async () => {
  const c = ctx();
  const texts = ['nothing yet', 'nothing yet', 'the outline now holds Heading'];
  c.driver.read = async () => ({ url: 'https://x/', title: 't', text: texts.shift() ?? '' });
  const server = createMcpServer(c);

  const res = await server.handle({ jsonrpc: '2.0', id: 20, method: 'tools/call', params: { name: 'browser_wait_until', arguments: { text: 'Heading', timeoutMs: 2000, intervalMs: 100 } } });
  const payload = JSON.parse(unwrap(res).content[0].text);

  assert.equal(payload.action.found, true);
  assert.ok(payload.page && payload.changed, 'the page state comes back with the verdict');
  assert.equal(c.driver.calls.filter(([name]) => name === 'waitForText').length, 1, 'the wait asks the wait primitive, not a full read');
  assert.ok(!c.driver.calls.some(([name]) => name === 'browser_read_page'), 'and it does not pay a second read before the page state');
});

test('a wait that runs out of budget reports instead of failing', async () => {
  const c = ctx();
  c.driver.waitForText = async (text: unknown, options?: unknown) => {
    const ms = typeof options === 'object' && options !== null && 'timeoutMs' in options ? Number((options as { timeoutMs?: unknown }).timeoutMs ?? 5) : 5;
    c.driver.calls.push(['waitForText', text, options]);
    await new Promise((r) => setTimeout(r, ms));
    return { url: 'https://x/', title: 't', text: 'never the text' };
  };
  const server = createMcpServer(c);

  const res = await server.handle({ jsonrpc: '2.0', id: 21, method: 'tools/call', params: { name: 'browser_wait_until', arguments: { text: 'Heading', timeoutMs: 500, intervalMs: 100 } } });
  const payload = JSON.parse(unwrap(res).content[0].text);

  assert.equal(payload.action.found, false);
  const waitCall = c.driver.calls[0];
  assert.ok(waitCall, 'a waitForText call happened');
  assert.equal((waitCall[2] as { timeoutMs?: number }).timeoutMs, 500, 'the wait was handed the full budget');
  assert.ok(Number.isFinite(payload.action.ms) && payload.action.ms >= 0, 'and the spent time comes back with the answer');
  assert.ok(payload.page && payload.changed, 'the page state comes back with the verdict');
});

test('a wait with nothing to wait for is refused before the first read', async () => {
  const c = ctx();
  let waits = 0;
  c.driver.waitForText = async () => { waits += 1; return { url: 'u', title: 't', text: '' }; };
  const server = createMcpServer(c);

  const res = await server.handle({ jsonrpc: '2.0', id: 22, method: 'tools/call', params: { name: 'browser_wait_until', arguments: {} } });

  assert.ok(unwrap(res)?.isError);
  assert.equal(waits, 0, 'a refused wait touches nothing');
});

test('every call reports how long the browser took', async () => {
  const server = createMcpServer(ctx());

  const res = await server.handle({ jsonrpc: '2.0', id: 23, method: 'tools/call', params: { name: 'browser_find_element', arguments: { role: 'menuitem' } } });
  const payload = JSON.parse(unwrap(res).content.at(-1).text);

  assert.equal(typeof payload.elapsedMs, 'number', 'the answer names the cost as a fact');
  assert.ok(payload.elapsedMs >= 0, 'and the number is a time');
  assert.equal(unwrap(res).content.length, 1, 'the answer is one document, not a cost line beside it');
});

test('key vocabularies are enumerated so a misspelling fails before the browser', async () => {
  const server = createMcpServer(ctx());
  const result = unwrap(await server.handle({ jsonrpc: '2.0', id: 24, method: 'tools/list', params: {} }));
  const byName = Object.fromEntries(result.tools.map((t: { name: string }) => [t.name, t]));

  assert.deepEqual(byName.browser_press_key.inputSchema.properties.modifiers.items.enum, ['Control', 'Alt', 'Shift', 'Meta']);
  assert.match(byName.browser_press_key.inputSchema.properties.key.description, /Enter.*ArrowLeft.*ArrowRight.*single printable ASCII/s);
});

// THE CHANGE SET IS TESTED AS A HINT, NOT A TRUTH.
// The full page rides every action so the agent is never stranded; changed names what moved since the last look at the same tab.
// Rows match by value — role, name, position — and the first look reports null, because its elements ARE the baseline.

const ROW_FILE = { role: 'menuitem', name: 'File', x: 73, y: 46 };
const ROW_INSERT = { role: 'menuitem', name: 'Insert', x: 204, y: 46 };
const ROW_TABLE = { role: 'menuitem', name: 'Table', x: 312, y: 180 };

async function actOn(server: any) {
  const res = await server.handle({ jsonrpc: '2.0', id: 30, method: 'tools/call', params: { name: 'browser_click', arguments: { x: 1, y: 1 } } });
  return JSON.parse(unwrap(res).content[0].text);
}

test('the first look at a tab carries the baseline rows, because there is nothing to compare', async () => {
  const c = ctx();
  c.driver.snapshot = async () => [ROW_FILE];
  const out = await actOn(createMcpServer(c));

  assert.equal(out.changed.baseline, true);
  assert.deepEqual(out.changed.added, [ROW_FILE]);
  assert.equal(out.page.rows, 1);
});

test('an unchanged page reports nothing changed', async () => {
  const c = ctx();
  c.driver.snapshot = async () => [ROW_FILE, ROW_INSERT];
  const server = createMcpServer(c);
  await actOn(server);

  const out = await actOn(server);

  assert.deepEqual(out.changed.added, []);
  assert.deepEqual(out.changed.moved, []);
  assert.equal(out.changed.removed, 0);
  assert.equal(out.changed.reshaped, false);
  assert.equal(out.changed.baseline, false);
});

test('added and moved rows are named', async () => {
  const c = ctx();
  const pages = [
    [ROW_FILE, ROW_INSERT, { role: 'button', name: 'Share', x: 1386, y: 30 }],
    [ROW_FILE, ROW_INSERT, { role: 'button', name: 'Share', x: 1390, y: 30 }, ROW_TABLE]
  ];
  c.driver.snapshot = async () => pages.shift() ?? [];
  const server = createMcpServer(c);
  await actOn(server);

  const out = await actOn(server);

  assert.deepEqual(out.changed.added, [ROW_TABLE]);
  assert.deepEqual(out.changed.moved, [{ role: 'button', name: 'Share', x: 1390, y: 30 }]);
  assert.equal(out.changed.removed, 0);
  assert.equal(out.changed.reshaped, false);
});

test('removed rows count without riding along', async () => {
  const c = ctx();
  const pages = [[ROW_FILE, ROW_TABLE], [ROW_FILE]];
  c.driver.snapshot = async () => pages.shift() ?? [];
  const server = createMcpServer(c);
  await actOn(server);

  const out = await actOn(server);

  assert.equal(out.changed.removed, 1);
  assert.deepEqual(out.changed.added, []);
});

test('a replaced page says reshaped instead of listing sixty new rows', async () => {
  const c = ctx();
  const pages = [
    [ROW_FILE, ROW_INSERT, ROW_TABLE],
    [{ role: 'button', name: 'Unrelated', x: 1, y: 1 }, { role: 'link', name: 'Other', x: 2, y: 2 }]
  ];
  c.driver.snapshot = async () => pages.shift() ?? [];
  const server = createMcpServer(c);
  await actOn(server);

  const out = await actOn(server);

  assert.equal(out.changed.reshaped, true);
  assert.deepEqual(out.changed.added, [], 'read the rows instead: everything moved');
  assert.equal(out.page.rows, 2, 'the count says what the page holds now');
});

// THE SETTLE IS ASSERTED BY ORDER, NOT BY A FLOOR.
// The old lock said the call took at least a hundred milliseconds, which only proved the timer existed.
// The page is now settled by watching it, so the proof is that the driver's settle ran once before the snapshot - not that the process was made to wait.

test('an action that already settled does not pay for a second settle', async () => {
  const c = ctx();
  c.driver.keys = async () => {
    c.driver.calls.push(['keys']);
    return { events: 1, chords: 1, chars: 0, moved: false, settled: true };
  };
  const server = createMcpServer(c);

  await server.handle({ jsonrpc: '2.0', id: 36, method: 'tools/call', params: { name: 'browser_run_steps', arguments: { steps: [{ action: 'stream', events: [{ key: 'a', modifiers: ['Control'] }] }] } } });

  assert.equal(c.driver.calls.filter(([name]) => name === 'settle').length, 0, 'the action settled once, and the page look trusts it');
});

// A WAIT THAT FOUND WHAT IT ASKED FOR DOES NOT LOOK AGAIN.
// wait, wait and wait each settle the page while they look, so the answer they return is already the page as it stands.
// A wait that ends on found:true paying a second settle before the snapshot is one round trip billed twice, measured at 42.0 ms of 48.1 ms for wait on a settled fixture.

test('a wait trusts the settle it already paid', async () => {
  for (const [name, args] of [
    ['browser_wait_until', { text: 'Row 7' }],
    ['browser_wait_until', { role: 'row', name: 'Row 7' }],
    ['browser_wait_until', {}]
  ]) {
    const c = ctx();
    c.driver.waitForText = async () => ({ text: 'Row 7' });
    c.driver.waitForRow = async () => ({ found: true, rows: [] });
    c.driver.waitForStill = async () => ({ still: true, quietMs: 120 });
    const server = createMcpServer(c);

    await server.handle({ jsonrpc: '2.0', id: 37, method: 'tools/call', params: { name, arguments: args } });

    assert.equal(c.driver.calls.filter(([called]) => called === 'settle').length, 0, `${name} settled the page itself, so the look trusts it`);
  }
});

test('an action settles on the page before looking, not on a timer', async () => {  const c = ctx();
  const order: any = [];
  c.driver.settle = async () => { order.push('settle'); return { waitedMs: 1, why: 'quiet' }; };
  c.driver.snapshot = async () => { order.push('snapshot'); return []; };
  const server = createMcpServer(c);

  await server.handle({ jsonrpc: '2.0', id: 31, method: 'tools/call', params: { name: 'browser_click', arguments: { x: 1, y: 1 } } });

  assert.deepEqual(order.slice(0, 2), ['settle', 'snapshot']);
});

test('a burst runs dependent steps in one call and looks at the page once', async () => {
  const c = ctx();
  c.driver.resolve = async (role, name) => {
    c.driver.calls.push(['resolve', role, name]);
    return { role, name, x: 10, y: 20, handle: 'opera-9' };
  };
  let snapshots = 0;
  c.driver.snapshot = async () => { snapshots += 1; return [{ role: 'menuitem', name: 'Insert', x: 204, y: 46 }]; };
  const server = createMcpServer(c);

  const res = await server.handle({
    jsonrpc: '2.0', id: 32, method: 'tools/call',
    params: {
      name: 'browser_run_steps',
      arguments: {
        steps: [
          { action: 'browser_find_element', role: 'menuitem', name: 'Insert' },
          { action: 'browser_click', refFromStep: 0 },
          { action: 'browser_type_text', text: 'hello' }
        ]
      }
    }
  });

  const out = JSON.parse(unwrap(res).content[0].text);

  assert.equal(out.action.ok, true);
  assert.equal(out.action.completedSteps, 3);
  assert.equal(out.action.results[0].handle, 'opera-9', 'the step carries its own answer');
  assert.equal(out.action.results[0].result, undefined, 'with no second box around it');
  assert.deepEqual(c.driver.calls.filter(([name]) => name === 'click'), [['click', null, null, 'opera-9']]);
  assert.equal(c.driver.calls.filter(([name]) => name === 'settle').length, 1, 'the burst settles once');
  assert.equal(snapshots, 1, 'the burst looks once');
  assert.ok(out.page, 'the one look rides along with the burst');
});

test('a burst that fails keeps its finished steps and still reports the page', async () => {
  const c = ctx();
  c.driver.clickRow = async () => { throw new Error('menu is gone'); };
  const server = createMcpServer(c);

  const res = await server.handle({
    jsonrpc: '2.0', id: 33, method: 'tools/call',
    params: {
      name: 'browser_run_steps',
      arguments: { steps: [{ action: 'browser_click', role: 'menuitem', name: 'Insert' }, { action: 'browser_type_text', text: 'no' }] }
    }
  });

  const out = JSON.parse(unwrap(res).content[0].text);

  assert.equal(out.action.ok, false);
  assert.equal(out.action.failedAt, 0);
  assert.match(out.action.error.message, /menu is gone/);
  assert.ok(!c.driver.calls.some(([name]) => name === 'browser_type_text'), 'the failed burst did not type');
  assert.ok(out.page, 'the page is still reported after the failure');
});

test('a read-only burst does not take the window away from the person', async () => {
  const c = ctx();
  c.driver.resolve = async (role, name) => {
    c.driver.calls.push(['resolve', role, name]);
    return { role, name, x: 10, y: 20, handle: 'opera-9' };
  };
  const server = createMcpServer(c);

  await server.handle({
    jsonrpc: '2.0', id: 34, method: 'tools/call',
    params: { name: 'browser_run_steps', arguments: { steps: [{ action: 'browser_find_element', role: 'menuitem', name: 'Insert' }] } }
  });

  assert.ok(!c.driver.calls.some(([name]) => name === 'ensureFront'));
});

test('an invalid burst is refused before the browser is touched', async () => {
  const c = ctx();
  const server = createMcpServer(c);

  const res = await server.handle({
    jsonrpc: '2.0', id: 35, method: 'tools/call',
    params: { name: 'browser_run_steps', arguments: { steps: [] } }
  });

  assert.match(failureOf(res), /at least 1 item/);
  assert.deepEqual(c.driver.calls, []);
});


// A PAGE WITH NO FILE INPUT IS A FAILURE.
// Measured live on Google Docs: upload answered inputFound: false as a successful tool call, so an agent reading it as done moved on with nothing in the document, and the road in - a drop - was fill.
// So it fails, names that, and carries the drop with it.

test('upload on a page with no file input fails and says which road is left', async () => {
  const without: any = fakeDriver();
  without.upload = async () => ({ inputFound: false, filename: 'a.png' });
  const server = createMcpServer(ctx(without));

  const res = await server.handle({
    jsonrpc: '2.0',
    id: 71,
    method: 'tools/call',
    params: { name: 'browser_upload_file', arguments: { filename: 'a.png', data: 'x' } }
  });

  assert.match(failureOf(res), /inputFound: false/);
  assert.match(failureOf(res), /browser_drop_file\(/, 'and the road that does work is in the answer');
});

test('upload carries a file without touching the native dialog', async () => {
  const c = ctx();
  c.driver.upload = async (options: any) => ({ inputFound: true, filename: options.filename, bytes: 5 });
  const server = createMcpServer(c);

  const res = await server.handle({ jsonrpc: '2.0', id: 33, method: 'tools/call', params: { name: 'browser_upload_file', arguments: { filename: 'pic.png', path: '/files/pic.png' } } });
  const payload = JSON.parse(unwrap(res).content[0].text);

  assert.deepEqual(payload.action, { inputFound: true, filename: 'pic.png', bytes: 5 });
  assert.ok(payload.page && payload.changed, 'the page state comes back with the result');
});

test('chooser toggles without touching the page', async () => {
  const c = ctx();
  c.driver.interceptFileChooser = async (enabled: any) => ({ intercepting: enabled });
  const server = createMcpServer(c);

  const res = await server.handle({ jsonrpc: '2.0', id: 34, method: 'tools/call', params: { name: 'browser_intercept_picker', arguments: { enabled: true } } });

  const payload = JSON.parse(unwrap(res).content[0].text);
  const { elapsedMs, ...facts } = payload;

  assert.equal(typeof elapsedMs, 'number', 'the answer carries the cost of the call');
  assert.deepEqual(facts, { intercepting: true, ok: true });
});

// THE STRAY TAB IS CLOSED AND NAMED, NOT LEFT.
// A drop the page refused is answered by Chrome the only way it can be: the file opens in a tab.
// Every rejected drop in the live drill left one behind and every accepted drop left none, so the tab is the failure signal as well as the litter — and the answer says so instead of quietly opening windows on the person screen.

// THE TAB APPEARS ONLY AFTER THE DROP.
// Chrome opens the file when the page refuses the drop, so the stray tab exists between the look before and the look after, and not one moment earlier — a stub that had it from the start would prove nothing about which look found it.

test('a drop Chrome answered by opening the file closes that tab and says so', async () => {
  const c = ctx();
  let refused = false;
  const base = [{ id: 't1', url: 'https://docs.google.com/', title: 'Docs' }];
  c.driver.tabs = async () => (refused
    ? [...base, { id: 't9', url: 'file:///files/pic.png', title: 'pic.png' }]
    : base);
  c.driver.dropFile = async () => {
    refused = true;
    return { dropped: true, filename: 'pic.png', bytes: 5, x: 1, y: 2, mimeType: 'image/png' };
  };
  c.resolveTab = async () => ['t1'];
  c.open = async () => c.driver;
  const server = createMcpServer(c);

  const res = await server.handle({
    jsonrpc: '2.0', id: 41, method: 'tools/call',
    params: { name: 'browser_drop_file', arguments: { tabId: 't1', x: 1, y: 2, filename: 'pic.png', path: '/files/pic.png' } }
  });
  const payload = JSON.parse(unwrap(res).content[0].text);

  assert.equal(payload.action.dropped, true);
  assert.equal(payload.action.openedInstead, true, 'the drop did not land and says so');
  assert.deepEqual(c.driver.calls.filter((call) => call[0] === 'close'), [['close', 't9']], 'and the tab it opened is closed');
});

test('a drop the page took leaves no tab and reports a clean drop', async () => {
  const c = ctx();
  c.resolveTab = async () => ['t1'];
  c.open = async () => c.driver;
  c.driver.dropFile = async () => ({ dropped: true, filename: 'pic.png', bytes: 5, x: 1, y: 2, mimeType: 'image/png' });
  const server = createMcpServer(c);

  const res = await server.handle({
    jsonrpc: '2.0', id: 42, method: 'tools/call',
    params: { name: 'browser_drop_file', arguments: { tabId: 't1', x: 1, y: 2, filename: 'pic.png', path: '/files/pic.png' } }
  });
  const payload = JSON.parse(unwrap(res).content[0].text);

  assert.equal(payload.action.openedInstead, false);
  assert.ok(!c.driver.calls.some((call) => call[0] === 'close'), 'nothing to close, nothing closed');
});

// THE FIXTURE KEEPS ITS OLD TITLE: the tests read a captured Bing results page, and the card names it the way Bing served it.
// The parser reads what the page said; the site's own name today is a different fact, held elsewhere.

test('browser_search_web answers with the structured results and closes its tab', async () => {
  const c = ctx();
  const server = createMcpServer(c);

  const res = await server.handle({
    jsonrpc: '2.0', id: 60, method: 'tools/call',
    params: { name: 'browser_search_web', arguments: { query: 'navego mcp' } }
  });
  const payload = JSON.parse(unwrap(res).content[0].text);

  assert.equal(payload.ok, true);
  assert.equal(payload.kind, 'browser_search_web');
  assert.equal(payload.search.engine, 'bing');
  assert.equal(payload.search.pages, 1);
  assert.equal(payload.search.count, 10);
  assert.equal(payload.search.truncated, true);
  assert.equal(payload.search.results[0].rank, 1);
  assert.equal(payload.search.results[0].title, 'Navego: Private Local MCP Browser Automation Bridge');
  assert.equal(payload.search.results[0].url, 'https://mcpmarket.com/server/navego');
  assert.equal(payload.search.results[0].site, 'mcpmarket.com');
  assert.ok(payload.search.results.every((result: any) => result.snippet.length > 0), 'every result carries its snippet');
  assert.ok(c.driver.calls.some((call) => call[0] === 'open' && call[1] === 'https://www.bing.com/search?q=navego%20mcp'));
  assert.deepEqual(c.driver.calls.at(-1), ['close', 't2'], 'the search tab is closed, nothing is left on the browser');
});

test('search across two pages navigates to the next first, merges and re-numbers', async () => {
  const c = ctx();
  const server = createMcpServer(c);

  const res = await server.handle({
    jsonrpc: '2.0', id: 61, method: 'tools/call',
    params: { name: 'browser_search_web', arguments: { query: 'navego mcp', pages: 2 } }
  });
  const payload = JSON.parse(unwrap(res).content[0].text);

  assert.equal(payload.search.pages, 2);
  assert.equal(payload.search.count, 11, 'ten cards from page 1 plus one from page 2');
  assert.equal(payload.search.truncated, false, 'no next-page link remains on page 2');
  assert.equal(payload.search.results.at(-1).rank, 11);
  assert.equal(payload.search.results.at(-1).title, 'Example Deep Dive');
  assert.ok(c.driver.calls.some((call) => call[0] === 'navigate' && call[1] === 'https://www.bing.com/search?q=navego%20mcp&first=11'));
  assert.deepEqual(c.driver.calls.at(-1), ['close', 't2']);
});

test('search refuses an empty query with the reason named', async () => {
  const c = ctx();
  const server = createMcpServer(c);

  const res = await server.handle({
    jsonrpc: '2.0', id: 62, method: 'tools/call',
    params: { name: 'browser_search_web', arguments: { query: '   ' } }
  });

  assert.match(failureOf(res), /non-empty query/);
  assert.ok(!c.driver.calls.some((call) => call[0] === 'open'), 'nothing reached the browser');
});

// THE TAB IS ASKED WHERE IT IS BEFORE IT IS READ.
// A background tab at about:blank reports zero rows and zero changes, which is the most still a page can be, so the call used to answer count: 0 before Bing had loaded.
// The fake below never reaches bing.com; the call must answer with a named refusal, not with an empty list.

test('search refuses loudly when the tab never reaches Bing', async () => {
  const c = ctx();
  const inspector = {
    close: () => {},
    waitForStill: async () => ({ still: true }),
    pageState: async () => ({ url: 'https://www.bing.com/search?q=anything', title: '', textChars: 0, focus: null }),
    evaluate: async () => ({ text: '', url: 'https://www.bing.com/search?q=anything', title: '', links: [], truncated: false })
  } as unknown as Driver;
  c.open = async () => inspector;
  const server = createMcpServer(c);

  const res = await server.handle({
    jsonrpc: '2.0', id: 63, method: 'tools/call',
    params: { name: 'browser_search_web', arguments: { query: 'anything', timeoutMs: 1500 } }
  });

  assert.ok(unwrap(res)?.isError, 'a tab that never renders Bing is refused, not answered with silence');
  assert.match(failureOf(res), /did not render/);
});
