
















import { isRecord } from '../lib/guards.js';
import { log } from '../lib/log.js';
import { resolveTabId } from './tab-content.js';
import '../lib/statement-file.js';

export const MANIFEST_KEY = 'opera_statement_manifest_v1';
const MAX_MANIFEST_ROWS = 500;

const DOWNLOAD_POLL_MS = 250;
const DEFAULT_DOWNLOAD_TIMEOUT_MS = 30000;

interface StatementRow {
  client: string;
  portal: string;
  period: string;
  file: string;
  path: string;
  bytes: number;
  kind: string;
  pages: number | null;
  pagesFrom: string;
  balance: { raw: string; digits: string | null } | null;
  balanceFrom: string | null;
  deliveredAt: string;
}

interface StatementManifest {
  rows: StatementRow[];
}





const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);






const FILENAME = /^[^\/:*?<>|\x22]+$/;

function requireFields(params: Record<string, unknown>): string {
  for (const field of ['client', 'portal', 'period', 'filename']) {
    const value = params[field];
    if (value === undefined || value === null || String(value).trim() === '') {
      throw new Error(`statement.download needs ${field}: the client, the portal, the month and the file name are what the delivery is counted by.`);
    }
  }
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(params.period))) {
    throw new Error(`statement.download period must be YYYY-MM, like 2026-09; got "${String(params.period)}".`);
  }
  const filename = String(params.filename);
  if (!FILENAME.test(filename) || filename === '.' || filename === '..') {
    throw new Error(`statement.download filename must be a file name, not a path: "${filename}".`);
  }
  return filename;
}

export async function loadManifest(): Promise<StatementManifest> {
  const bag = await chrome.storage.local.get<Record<string, unknown>>(MANIFEST_KEY);
  const stored: unknown = bag[MANIFEST_KEY];
  if (isRecord(stored) && Array.isArray(stored.rows)) return { rows: stored.rows };
  return { rows: [] };
}

async function saveManifest(manifest: StatementManifest): Promise<StatementManifest> {
  const rows = manifest.rows.slice(-MAX_MANIFEST_ROWS);
  await chrome.storage.local.set({ [MANIFEST_KEY]: { rows } });
  return { rows };
}

export async function statementManifest() {
  const manifest = await loadManifest();
  return {
    ok: true,
    rows: manifest.rows,
    delivered: manifest.rows.length,
    clients: [...new Set(manifest.rows.map((row) => row.client))].sort(byText),
    periods: [...new Set(manifest.rows.map((row) => row.period))].sort(byText)
  };
}





async function waitForDownload(downloadId: number, timeoutMs: number): Promise<chrome.downloads.DownloadItem> {

  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const [item] = await chrome.downloads.search({ id: downloadId });
    if (item) {
      if (item.state === 'complete') return item;
      if (item.state === 'interrupted') {
        throw new Error(`the download was interrupted: ${item.error || 'the browser gave no reason'}.`);
      }
    }
    if (Date.now() >= deadline) {
      throw new Error(`the download did not finish within ${timeoutMs}ms.`);
    }
    await new Promise<void>((resolve) => setTimeout(resolve, DOWNLOAD_POLL_MS));
  }
}









interface FileVerification {
  ok: true;
  bytes: number;
  kind: string;
  pages: number | null;
  pagesFrom: string;
}

async function verifyInPage(tabId: number, url: string): Promise<FileVerification> {
  await chrome.scripting.executeScript({ target: { tabId }, files: ['lib/statement-file.js'] });
  const [injection] = await chrome.scripting.executeScript({
    target: { tabId },
    func: async (target: string): Promise<
      { ok: false; error: string } | { ok: true; bytes: number; kind: string; pages: number | null; pagesFrom: string }
    > => {
      const helpers = globalThis.NavegoStatementFile;
      if (!helpers) return { ok: false, error: 'the statement helpers were not injected into the page.' };
      const noStore = { credentials: 'include' as const, cache: 'no-store' as const };
      let response: Response | undefined;
      try {
        response = await fetch(target, noStore);
      } catch (error) {
        return { ok: false, error: `the page could not fetch the file: ${error instanceof Error ? error.message : String(error)}` };
      }
      if (!response.ok) return { ok: false, error: `the page fetched HTTP ${response.status} for the file.` };
      const bytes = new Uint8Array(await response.arrayBuffer());
      const kind = helpers.kindOf(bytes);
      const pages = kind === 'pdf' ? helpers.countPages(bytes) : null;
      return { ok: true, bytes: bytes.length, kind, pages, pagesFrom: helpers.pagesFrom(kind, pages || 0) };
    },
    args: [url]
  });
  const outcome = injection?.result;
  if (!outcome) throw new Error('the page did not answer the file verification.');
  if (outcome.ok === false) throw new Error(outcome.error || 'the page could not read the file.');
  return outcome;
}

export async function statementDownload(params: Record<string, unknown> = {}) {
  const filename = requireFields(params);
  const url = String(params.url || '').trim();
  if (!/^https?:\/\//i.test(url)) {
    throw new Error('statement.download needs the http(s) url of the file to fetch.');
  }
  const tabId = await resolveTabId(params);
  const timeoutMs = Number(params.timeoutMs) > 0 ? Number(params.timeoutMs) : DEFAULT_DOWNLOAD_TIMEOUT_MS;

  const downloadId = await chrome.downloads.download({
    url,
    filename,
    conflictAction: 'overwrite',
    saveAs: false
  });

  const item = await waitForDownload(downloadId, timeoutMs);
  const proof = await verifyInPage(tabId, url);

  const row = {
    client: String(params.client),
    portal: String(params.portal),
    period: String(params.period),
    file: item.filename || filename,
    path: item.filename || filename,
    bytes: proof.bytes ?? item.fileSize ?? 0,
    kind: proof.kind,
    pages: proof.pages ?? null,
    pagesFrom: proof.pagesFrom,
    balance: params.balance
      ? { raw: String(params.balance), digits: globalThis.NavegoStatementFile?.balanceDigits(params.balance) ?? null }
      : null,
    balanceFrom: params.balance ? String(params.balanceFrom || 'the page the statement was downloaded from') : null,
    deliveredAt: new Date().toISOString()
  };

  const manifest = await loadManifest();
  const same = (entry: StatementRow): boolean => entry.client === row.client && entry.portal === row.portal && entry.period === row.period;
  const existing = manifest.rows.find(same);
  if (existing && !params.replace) {
    return {
      ok: true,
      duplicate: true,
      row: existing,
      manifest: { delivered: manifest.rows.length },
      why: `${row.client} ${row.portal} ${row.period} is already in the manifest; a second line would bill the same client-month twice. Send replace:true only when the first file was wrong.`
    };
  }
  const rows = existing
    ? manifest.rows.map((entry) => (same(entry) ? row : entry))
    : [...manifest.rows, row];
  const saved = await saveManifest({ rows });
  log.debug('STATEMENT_DELIVERED', `${row.client} ${row.period} ${row.kind} ${row.bytes}B`);
  return {
    ok: true,
    duplicate: false,
    row,
    manifest: {
      delivered: saved.rows.length,
      clients: [...new Set(saved.rows.map((entry) => entry.client))].sort(byText),
      periods: [...new Set(saved.rows.map((entry) => entry.period))].sort(byText)
    }
  };
}
