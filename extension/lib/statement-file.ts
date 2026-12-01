













(() => {
  'use strict';

  const scope = globalThis;
  if (scope.NavegoStatementFile) return;

  const PDF_HEAD = [0x25, 0x50, 0x44, 0x46, 0x2d];
  const ZIP_HEAD = [0x50, 0x4b, 0x03, 0x04];
  const OLE_HEAD = [0xd0, 0xcf, 0x11, 0xe0];

  const startsWith = (bytes: Uint8Array, head: number[]) => {
    if (!bytes || bytes.length < head.length) return false;
    for (let i = 0; i < head.length; i += 1) {
      if (bytes[i] !== head[i]) return false;
    }
    return true;
  };



  const kindOf = (bytes: Uint8Array) => {
    if (startsWith(bytes, PDF_HEAD)) return 'pdf';
    if (startsWith(bytes, ZIP_HEAD)) return 'zip';
    if (startsWith(bytes, OLE_HEAD)) return 'ole';
    return 'other';
  };

  const latin1 = (bytes: Uint8Array) => {
    let out = '';
    const step = 0x8000;
    for (let i = 0; i < bytes.length; i += step) {
      out += String.fromCharCode(...bytes.subarray(i, i + step));
    }
    return out;
  };



  const countPages = (bytes: Uint8Array) => {
    const text = latin1(bytes);
    const found = text.match(/\/Type\s*\/Page(?![s])/g);
    return found ? found.length : 0;
  };



  const pagesFrom = (kind: string, pages: number) => {
    if (kind !== 'pdf') return `not a PDF: sniffed as ${kind}`;
    if (!pages) return 'the file packs its pages into a compressed stream, so the count is not visible';
    return 'counted from the file structure';
  };





  const balanceDigits = (raw: unknown) => {
    let text = String(raw ?? '').trim();
    if (text === '') return null;
    const negative = /^\s*\(.*\)\s*$/.test(text) || /^\s*-/.test(text);
    text = text.replace(/[()]/g, '').replace(/,\d{1,2}\s*$/, '');
    const digits = text.replace(/\D+/g, '').replace(/^0+(?=\d)/, '');
    return digits ? `${negative ? '-' : ''}${digits}` : null;
  };

  scope.NavegoStatementFile = { kindOf, countPages, pagesFrom, balanceDigits };
})();
