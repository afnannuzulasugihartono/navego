









import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { launchProofBrowser, serveCompany, sha256, speakMcp } from '../proof/proof-run.ts';




const BRIDGE_PORT = 9451;




const DEBUG_PORT = 9455;




const MARKS = ['Portal Mitra', 'Unduh CSV'];




const CONTROL = { role: 'link', name: 'Unduh CSV' };





const OWN_LINK_WAIT_MS = 5000;





export function chromeIgnoresLoadExtension(product: string): boolean {
  const match = /^Chrome\/(\d+)\./.exec(String(product ?? '').trim());
  return match ? Number(match[1]) >= 137 : false;
}

export function majorOf(product: string): number | null {
  const match = /^Chrome\/(\d+)\./.exec(String(product ?? '').trim());
  return match ? Number(match[1]) : null;
}





export function roadFor({ mode }: { mode?: string | undefined } = {}): string {
  if (mode === 'own') {
    return 'The extension in `extension/` was loaded into a real Chrome, it opened the loopback bridge itself, and the local MCP server answered over that bridge. A debugging port was open on that Chrome to launch it; every call below still travelled over the bridge.';
  }
  if (mode === 'joined') {
    return 'The loopback bridge was already up on this machine with the extension linked to it, so the local MCP server joined that bridge and every call below travelled through the extension. No debugging port, no cloud relay.';
  }
  return 'The recorded rows carry no header, so the road this run took cannot be read from the jsonl.';
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));





export function extensionId(key: string): string {
  const digest = crypto.createHash('sha256').update(Buffer.from(String(key), 'base64')).digest();
  let id = '';
  for (const byte of digest.subarray(0, 16)) {
    id += String.fromCharCode(97 + (byte >> 4)) + String.fromCharCode(97 + (byte & 15));
  }
  return id;
}

const bodyRecord = async (response: Response): Promise<Record<string, unknown> | null> => {
  const body: unknown = await response.json();
  return typeof body === 'object' && body !== null ? body as Record<string, unknown> : null;
};

const health = (port: number) => fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(2000) })
  .then(bodyRecord)
  .catch(() => null);




async function waitForLink(port: number, { timeoutMs = 60000 }: { timeoutMs?: number } = {}) {
  const deadline = Date.now() + timeoutMs;
  let last = null;
  while (Date.now() < deadline) {
    last = await health(port);
    if (last?.ok === true && last.linked === true) return last;
    await sleep(250);
  }
  throw new Error(`the extension did not reach the bridge on 127.0.0.1:${port} within ${timeoutMs} ms; health said ${JSON.stringify(last)}`);
}






async function runExtensionProof({
  root = process.cwd(),
  bridgePort = BRIDGE_PORT,
  debugPort = DEBUG_PORT,
  downloads = null
} = {}) {
  const company = path.join(root, 'tests', 'fixtures', 'mock-company');
  const extension = path.join(root, 'extension');
  const manifest = JSON.parse(fs.readFileSync(path.join(extension, 'manifest.json'), 'utf8'));
  const id = extensionId(manifest.key);
  const work = downloads ?? fs.mkdtempSync(path.join(os.tmpdir(), 'opera-extension-'));
  fs.mkdirSync(work, { recursive: true });

  const holder = await health(bridgePort);





  const mode = holder?.linked === true ? 'joined' : 'own';
  const portal = await serveCompany(company);
  const mcp = speakMcp({
    port: debugPort,
    cwd: root,
    env: { ...process.env, NAVEGO_BRIDGE_PORT: String(bridgePort) }
  });
  const rows: Array<Record<string, unknown>> = [];
  let browser: Awaited<ReturnType<typeof launchProofBrowser>> | null = null;

  const note = (row: Record<string, unknown>) => {
    rows.push(row);
    return row;
  };

  try {
    const ready = await mcp.initialize() as { serverInfo?: { name?: string } } | undefined;
    const tools = await mcp.listTools();
    if (mode === 'own') {
      browser = await launchProofBrowser({
        port: debugPort,
        extraArgs: [
          `--load-extension=${extension}`,
          `--disable-extensions-except=${extension}`,
          '--headless=new'
        ]
      });






      const version = await fetch(`http://127.0.0.1:${debugPort}/json/version`)
        .then(bodyRecord)
        .catch(() => null);
      const link = await waitForLink(bridgePort, { timeoutMs: OWN_LINK_WAIT_MS })
        .then((answer) => answer, () => null);
      if (!link) {
        const suspect = chromeIgnoresLoadExtension(String(version?.Browser ?? ''))
          ? ` The launched Chrome is major ${majorOf(String(version?.Browser ?? ''))}, and branded Chrome 137 and newer ignore --load-extension - Chrome for Testing and Chromium still honour it.`
          : '';
        throw new Error(`the extension did not reach the bridge on 127.0.0.1:${bridgePort} within ${OWN_LINK_WAIT_MS} ms; health said ${JSON.stringify(link ? { ok: true, linked: true } : null)}.${suspect} Own mode launches its own browser; link the extension in an everyday browser instead and run with that bridge already up.`);
      }
    }
    const version = browser
      ? await fetch(`http://127.0.0.1:${debugPort}/json/version`).then(bodyRecord)
      : await health(bridgePort);

    await waitForLink(bridgePort);

    note({
      kind: 'header',
      transport: 'bridge',
      mode,
      bridgePort,
      extensionId: id,
      browser: browser?.name ?? 'the browser the extension was linked to',
      browserVersion: String(version?.Browser ?? ''),
      server: ready?.serverInfo?.name ?? 'unknown',
      toolCount: tools.length,
      startedAt: new Date().toISOString()
    });

    const status = await mcp.tool('browser_status', {});
    if (Number(status.answer?.port) !== Number(bridgePort)) {
      throw new Error(`the drive answered on port ${status.answer?.port}, not the bridge on ${bridgePort}; nothing was recorded`);
    }
    note({ kind: 'call', tool: 'browser_status', ok: true, ms: status.ms, note: `the bridge on ${bridgePort} is the road in use` });

    process.stderr.write('extension run: status done\n');
    const opened = await mcp.tool('browser_open_url', { url: portal.url });
    const tabId = opened.answer?.action?.id;
    if (!tabId) throw new Error('goto returned no tab id');
    note({ kind: 'call', tool: 'browser_open_url', ok: true, ms: opened.ms, note: `tab ${tabId} opened the fixture portal` });

    process.stderr.write('extension run: goto done\n');
    const read = await mcp.tool('browser_read_page', { tabId });
    const text = String(read.answer?.text ?? '');
    for (const mark of MARKS) {
      if (!text.includes(mark)) throw new Error(`read did not show ${mark}`);
    }
    note({ kind: 'call', tool: 'browser_read_page', ok: true, ms: read.ms, note: `${text.length} characters read from the portal` });

    process.stderr.write('extension run: read done\n');
    const found = await mcp.tool('browser_find_element', { tabId, mode: 'text', text: 'Unduh CSV' });
    const matches = Array.isArray(found.answer) ? found.answer : [];
    if (!matches.length) throw new Error('find did not find the download control');
    note({ kind: 'call', tool: 'browser_find_element', ok: true, ms: found.ms, note: `${matches.length} match for "Unduh CSV" (mode text)` });

    process.stderr.write('extension run: find done\n');
    const grabbed = await mcp.tool('browser_download_file', {
      tabId,
      ...CONTROL,
      dir: work,
      saveAs: 'transaksi-2026-09.csv',
      timeoutMs: 30000
    });
    process.stderr.write('extension run: download done\n');
    if (grabbed.answer?.downloaded !== true) throw new Error(`download failed: ${grabbed.answer?.why ?? 'no reason given'}`);
    const csv = grabbed.answer.path;
    const hash = sha256(csv);
    const fixtureHash = sha256(path.join(company, 'transaksi-2026-09.csv'));
    if (hash !== fixtureHash) throw new Error(`the downloaded CSV is not the fixture: ${hash} versus ${fixtureHash}`);





    const pressed = grabbed.answer.clicked;
    if (!pressed || !Number.isFinite(Number(pressed.x)) || !Number.isFinite(Number(pressed.y))) {
      throw new Error('the download arrived without a press behind it, so nothing was recorded');
    }
    note({
      kind: 'download',
      tool: 'browser_download_file',
      ok: true,
      ms: grabbed.ms,
      file: path.basename(csv),
      bytes: grabbed.answer.bytes,
      sha256: hash,
      sameAs: 'tests/fixtures/mock-company/transaksi-2026-09.csv',
      pressed: {
        x: Math.round(Number(pressed.x)),
        y: Math.round(Number(pressed.y)),
        control: CONTROL,
        hit: pressed.hit ?? null,
        handle: pressed.handle ?? null
      },
      note: `pressed the download control "${CONTROL.name}" at ${Math.round(Number(pressed.x))},${Math.round(Number(pressed.y))}; ${grabbed.answer.bytes} bytes landed, armed through ${grabbed.answer.armedVia}`
    });

    const shot = await mcp.tool('browser_screenshot', { tabId });
    const jpegData = shot.image;
    if (!jpegData) throw new Error('shot returned no picture');
    note({ kind: 'call', tool: 'browser_screenshot', ok: true, ms: shot.ms, note: `${Math.round((jpegData.length * 3) / 4)} picture bytes` });

    const closed = await mcp.tool('browser_close_tab', { tabId });
    note({ kind: 'call', tool: 'browser_close_tab', ok: true, ms: closed.ms, note: `tab ${closed.answer?.id ?? tabId} closed` });

    return { rows, jpeg: jpegData, browser: browser?.name ?? 'the browser the extension was linked to', extensionId: id };
  } finally {
    await mcp.close().catch(() => null);
    browser?.close();
    await portal.close();
    if (!downloads) fs.rmSync(work, { recursive: true, force: true });
  }
}









export function recordMarkdown({ rows, browser, extensionId: id }: { rows: Array<Record<string, unknown>>; browser: string; extensionId: string }) {
  const calls = rows.filter((row) => row.kind === 'call' || row.kind === 'download');
  const download = calls.find((row) => row.kind === 'download');
  const header = rows.find((row) => row.kind === 'header');
  return [
    '# Extension run: the extension drove the browser',
    '',
    roadFor({ mode: header?.mode as string | undefined }),
    '',
    `Browser: ${browser}. Extension id: \`${id}\`. Bridge: 127.0.0.1:${header?.bridgePort ?? BRIDGE_PORT}. Tools the server advertised: ${header?.toolCount ?? 0}.`,
    '',
    '| # | call | what it left |',
    '| --- | --- | --- |',
    ...calls.map((row, index) => `| ${index + 1} | \`${row.tool}\` | ${row.note ?? 'ok'} |`),
    '',
    '| file | bytes | sha256 | equals |',
    '| --- | --- | --- | --- |',
    `| \`${download?.file}\` | ${download?.bytes} | \`${download?.sha256}\` | \`${download?.sameAs}\` |`,
    '',
    '`tests/extension/extension-run.test.ts` re-hashes the fixture in the tree and compares it with the hash in `2026-11-06-extension-first-win.jsonl`, so the record cannot claim bytes the fixture does not hold. It does not drive a browser again, so the calls themselves are proven by the run and not by the test.',
    ''
  ].join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await runExtensionProof();
  const dir = path.join(process.cwd(), 'docs', 'proof');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'extension-portal.jpg'), Buffer.from(result.jpeg, 'base64'));
  fs.writeFileSync(path.join(dir, '2026-11-06-extension-first-win.jsonl'), `${result.rows.map((row) => JSON.stringify(row)).join('\n')}\n`);
  fs.writeFileSync(path.join(dir, '2026-11-06-extension-first-win.md'), recordMarkdown(result));
  console.log(`extension run: ${result.rows.length} lines recorded, extension ${result.extensionId}`);
}
