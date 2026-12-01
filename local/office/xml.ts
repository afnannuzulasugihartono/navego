













const AMP = String.fromCharCode(38);

export function escapeXml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, `${AMP}amp;`)
    .replace(/</g, `${AMP}lt;`)
    .replace(/>/g, `${AMP}gt;`)
    .replace(/"/g, `${AMP}quot;`)
    .replace(/'/g, `${AMP}apos;`);
}

export function columnName(index: number): string {
  let name = '';
  let value = Number(index) || 0;
  do {
    name = String.fromCharCode(65 + (value % 26)) + name;
    value = Math.floor(value / 26) - 1;
  } while (value >= 0);
  return name;
}

export function cellAddress(column: number, row: number): string {
  return `${columnName(column)}${row}`;
}
