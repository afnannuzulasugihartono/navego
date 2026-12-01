











export interface QrisField {
  tag: string;
  value: string;
}

export type ParsedQris = QrisField[];

export function crc16CcittFalse(text: string): string {
  let crc = 0xffff;
  const bytes = new TextEncoder().encode(text);
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}




export function parseQris(payload: string | undefined): ParsedQris {
  if (typeof payload !== 'string' || payload.length < 4) return [];
  const fields: ParsedQris = [];
  let at = 0;
  while (at + 4 <= payload.length) {
    const tag = payload.slice(at, at + 2);
    const length = Number(payload.slice(at + 2, at + 4));
    if (!Number.isInteger(length) || length < 0) return [];
    const value = payload.slice(at + 4, at + 4 + length);
    if (value.length !== length) return [];
    fields.push({ tag, value });
    at += 4 + length;
  }
  return at === payload.length ? fields : [];
}

export function serializeQris(fields: ParsedQris): string {
  return fields.map((field) => `${field.tag}${String(field.value.length).padStart(2, '0')}${field.value}`).join('');
}

function setField(fields: ParsedQris, tag: string, value: string): void {
  const existing = fields.find((field) => field.tag === tag);
  if (existing) existing.value = value;
  else fields.push({ tag, value });
}







function insertAmount(fields: ParsedQris, amount: number): ParsedQris {
  const without = fields.filter((field) => field.tag !== '54');
  const at = without.findIndex((field) => field.tag === '58');
  const field: QrisField = { tag: '54', value: String(amount) };
  if (at === -1) without.push(field);
  else without.splice(at, 0, field);
  return without;
}

export function toDynamicQris(staticPayload: string | undefined, amountRupiah: number): string | null {
  if (!Number.isInteger(amountRupiah) || amountRupiah <= 0) return null;
  const parsed = parseQris(staticPayload);
  if (!parsed.length) return null;
  if (parsed[0]?.tag !== '00' || parsed[0].value !== '01') return null;

  let fields = parsed.filter((field) => field.tag !== '63');
  setField(fields, '01', '12');
  fields = insertAmount(fields, amountRupiah);





  const body = serializeQris(fields);
  return `${body}6304${crc16CcittFalse(`${body}6304`)}`;
}

export function qrisAmount(payload: string | undefined): number | null {
  const field = parseQris(payload).find((entry) => entry.tag === '54');
  const amount = Number(field?.value);
  return Number.isInteger(amount) && amount > 0 ? amount : null;
}

export function qrisCategory(payload: string | undefined): string | null {
  const field = parseQris(payload).find((entry) => entry.tag === '62');
  const sub = field ? parseQris(field.value).find((entry) => entry.tag === '07') : null;
  return sub?.value ?? null;
}
