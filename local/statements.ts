













import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PERIOD_SHAPE = /^\d{4}-(0[1-9]|1[0-2])$/;
const EXT_SHAPE = /^[a-z0-9]{2,5}$/;





const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);





export interface StatementJobInput {
  client: string;
  portal: string;
  period: string;
}

export interface StatementCardInput extends StatementJobInput {
  root?: string | null | undefined;
  url?: string | null | undefined;
  ext?: string | undefined;
}

export interface StatementDeliveredInput extends StatementJobInput {
  path: string;
  balance?: string | null | undefined;
  manifest?: string | null | undefined;
  replace?: boolean | undefined;
}

export interface ManifestRow extends StatementJobInput {
  file: string;
  path: string;
  bytes: number;
  kind: string | null;
  pages: number | null;
  pagesFrom: string;
  balance: { raw: string; digits: string | null } | null;
  balanceFrom: string | null;
  deliveredAt: string;
}




function trimHyphens(value: string): string {
  let from = 0;
  let to = value.length;
  while (from < to && value[from] === '-') from += 1;
  while (to > from && value[to - 1] === '-') to -= 1;
  return value.slice(from, to);
}

export function slug(text: unknown): string {
  const cleaned = String(text ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  const trimmed = trimHyphens(cleaned).slice(0, 60);
  return trimHyphens(trimmed) || 'untitled';
}




function statementsRoot(): string {
  return path.join(os.homedir(), 'Downloads', 'opera-statements');
}





function jobShape(job: { client: unknown; portal: unknown; period: unknown }): asserts job is StatementJobInput {
  const record = job as Record<string, unknown>;
  for (const field of ['client', 'portal', 'period']) {
    if (record[field] === null || record[field] === undefined || String(record[field]).trim() === '') {
      throw new Error(`a statement job needs ${field}: the client, the portal and the month are what the delivery is counted by.`);
    }
  }
  if (!PERIOD_SHAPE.test(String(job.period))) {
    throw new Error(`the period must be YYYY-MM, like 2026-09; got "${job.period}". A month is the unit that gets billed, so a loose one cannot be fixed later.`);
  }
}

export function statementCard({ client, portal, period, root = null, url = null, ext = 'pdf' }: StatementCardInput = {} as StatementCardInput) {
  jobShape({ client, portal, period });
  if (!EXT_SHAPE.test(String(ext))) {
    throw new Error(`ext must be a file extension like pdf or csv; got "${ext}"`);
  }
  const base = path.resolve(String(root ?? statementsRoot()));
  const dir = path.join(base, String(period), slug(client));
  const saveAs = `${slug(client)}-${slug(portal)}-${period}.${ext}`;
  const file = path.join(dir, saveAs);
  return {
    client: String(client),
    portal: String(portal),
    period: String(period),
    url: url === null || url === undefined ? null : String(url),
    dir,
    saveAs,
    path: file,
    manifest: path.join(base, String(period), 'manifest.json'),
    exists: fs.existsSync(file),
    steps: [
      'goto the portal page the person named, or the statement page if they gave one directly',
      'if the page asks to sign in, stop and ask the person to sign in in this browser - never type a password',
      'read and check the account and the month on screen against this card before going further',
      'find for the download control by the words the portal uses (Unduh, Download, PDF, Statement) - the words are the site\'s, so this is a look and not a guess',
      'download with dir and saveAs, and act only on downloaded:true',
      'read the closing balance off the page, then delivered with the path and that balance'
    ],
    proof: [
      'download answered downloaded:true and named this path',
      'the file is on disk, is not a .crdownload, and is larger than zero bytes',
      'a PDF keeps its page count from its own structure; other kinds are named as what they are',
      'the closing balance is recorded with the page as its source, because the number a bookkeeper reconciles is the one the portal showed'
    ],
    refuse: [
      'a .crdownload or a zero-byte file is not a delivery',
      'typing a password, or answering a bank\'s one-time code, is not something this job does',
      'a month that is not on screen is not the month being delivered, whatever the card says'
    ]
  };
}





function kindOf(head: Buffer): string {
  if (head.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf';
  if (head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04) return 'zip';
  if (head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0) return 'ole';
  return 'other';
}





function countPdfPages(bytes: Buffer | Uint8Array): number {
  const text = bytes.toString('latin1');
  const found = text.match(/\/Type\s*\/Page(?![s])/g);
  return found ? found.length : 0;
}






export function balanceDigits(raw: unknown): string | null {
  let text = String(raw ?? '').trim();
  if (text === '') return null;
  const negative = /^\s*\(.*\)\s*$/.test(text) || /^\s*-/.test(text);
  text = text.replace(/[()]/g, '').replace(/,\d{1,2}\s*$/, '');
  const digits = text.replace(/\D+/g, '').replace(/^0+(?=\d)/, '');
  return digits ? `${negative ? '-' : ''}${digits}` : null;
}

function readManifest(file: string): ManifestRow[] {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') return [];
    const message = (error as Error)?.message ?? String(error);
    throw new Error(`the manifest at ${file} exists but cannot be read (${message}); move it aside or fix it, or a delivery would overwrite a record it cannot see`);
  }
}

export function statementDelivered({
  client, portal, period, path: file, balance = null, manifest = null, replace = false
}: StatementDeliveredInput) {
  jobShape({ client, portal, period });
  if (!file || String(file).trim() === '') {
    throw new Error('delivered needs path: the file download answered with. Without it there is nothing to verify.');
  }
  const where = path.resolve(String(file));
  if (where.endsWith('.crdownload') || where.endsWith('.tmp')) {
    throw new Error(`${path.basename(where)} is still being written; wait until download answers downloaded:true and hand over that path`);
  }
  let stat!: fs.Stats;
  try {
    stat = fs.statSync(where);
  } catch (error: unknown) {
    const errno = (error as NodeJS.ErrnoException)?.code ?? (error as Error)?.message ?? String(error);
    throw new Error(`no file at ${where} (${errno}); pass the path download returned, because a name you expected is not evidence`);
  }
  if (!stat.isFile()) throw new Error(`${where} is not a file; a folder cannot be a delivered statement`);
  if (stat.size === 0) throw new Error(`${where} is zero bytes; a file that landed empty is a failed download wearing a name`);

  const bytes = fs.readFileSync(where);
  const kind = kindOf(bytes.subarray(0, 8));



  if (path.extname(where).toLowerCase() === '.pdf' && kind !== 'pdf') {
    throw new Error(`${path.basename(where)} is named .pdf but its bytes sniff as ${kind}; a workbook or a folder archive is not a PDF statement. Save the real document under this name, or name the file for the kind it really is.`);
  }
  const pages = kind === 'pdf' ? countPdfPages(bytes) : null;
  const digits = balanceDigits(balance);
  const record = {
    client: String(client),
    portal: String(portal),
    period: String(period),
    file: path.basename(where),
    path: where,
    bytes: stat.size,
    kind,
    pages: pages === 0 ? null : pages,
    pagesFrom: kind !== 'pdf'
      ? `not a PDF: sniffed as ${kind}`
      : pages === 0
        ? 'the file packs its pages into a compressed stream, so the count is not visible'
        : 'counted from the file structure',
    balance: balance === null || balance === undefined || String(balance).trim() === ''
      ? null
      : { raw: String(balance).trim(), digits },
    balanceFrom: balance === null || balance === undefined || String(balance).trim() === '' ? null : 'the page the statement was downloaded from',
    deliveredAt: new Date().toISOString()
  };

  const where2 = manifest === null || manifest === undefined
    ? path.join(path.dirname(where), 'manifest.json')
    : path.resolve(String(manifest));
  const rows = readManifest(where2);
  const same = (row: { client: string; portal: string; period: string }): boolean => row.client === record.client && row.portal === record.portal && row.period === record.period;
  const existing = rows.find(same) ?? null;
  if (existing && !replace) {
    return {
      duplicate: true,
      record: existing,
      manifest: { path: where2, delivered: rows.length },
      why: `${record.client} ${record.portal} ${record.period} is already in the manifest; a second line would bill the same client-month twice. Pass replace:true only when the first file was wrong.`
    };
  }

  const next = existing ? rows.map((row) => (same(row) ? record : row)) : [...rows, record];
  fs.mkdirSync(path.dirname(where2), { recursive: true });
  const tmp = `${where2}.writing`;
  fs.writeFileSync(tmp, `${JSON.stringify(next, null, 1)}\n`);
  fs.rmSync(where2, { force: true });
  fs.renameSync(tmp, where2);

  return {
    duplicate: false,
    record,
    manifest: {
      path: where2,
      delivered: next.length,
      periods: [...new Set(next.map((row) => row.period))].sort(byText),
      clients: [...new Set(next.map((row) => row.client))].sort(byText)
    }
  };
}
