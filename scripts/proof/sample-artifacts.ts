











import fs from 'node:fs';
import path from 'node:path';

import { spreadsheetFromFile } from '../../local/spreadsheets.js';
import { deckFromFile } from '../../local/decks.js';
import { documentDocxFromFile } from '../../local/documents.js';

const company = path.resolve('tests/fixtures/mock-company');
const siteRoot = path.resolve('site');
const outDir = path.resolve(process.argv[2] ?? 'site/public/contoh');
if (outDir !== siteRoot && !outDir.startsWith(siteRoot + path.sep)) {
  throw new Error(`refusing to write outside ${siteRoot}: ${outDir}`);
}
fs.mkdirSync(outDir, { recursive: true });

const workbook = spreadsheetFromFile({
  source: path.join(company, 'transaksi-2026-09.csv'),
  client: 'Sinar Jaya',
  title: 'Laporan Keuangan September 2026',
  period: '2026-09',
  periodColumn: 'Tanggal',
  groupBy: 'Akun',
  valueColumn: 'Jumlah',
  out: path.join(outDir, 'laporan-keuangan-2026-09.xlsx')
});

const deck = deckFromFile({
  source: path.join(company, 'strategi.json'),
  report: workbook.plan,
  out: path.join(outDir, 'rencana-strategis-2027.pptx')
});

const paper = documentDocxFromFile({
  source: path.join(company, 'riset-promo.json'),
  out: path.join(outDir, 'riset-promo.docx')
});

const marketing = documentDocxFromFile({
  source: path.join(company, 'pemasaran.json'),
  out: path.join(outDir, 'rencana-pemasaran-2027.docx')
});

for (const artifact of [workbook, deck, paper, marketing]) {
  console.log(`${artifact.out} ${fs.readFileSync(artifact.out).length} bytes`);
}
