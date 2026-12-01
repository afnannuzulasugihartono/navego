


























































import { createHash, createHmac } from 'node:crypto';

function hmacSha512(secret: string, payload: string | Buffer): string {
  return createHmac('sha512', secret).update(payload).digest('hex');
}

function sameText(expected: unknown, given: unknown): boolean {
  if (typeof expected !== 'string' || typeof given !== 'string') return false;
  if (expected.length !== given.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= expected.charCodeAt(index) ^ given.charCodeAt(index);
  }
  return difference === 0;
}

export function invoiceToken(invoiceId: unknown, secret: unknown): string {
  const id = String(invoiceId ?? '');
  return hmacSha512(String(secret ?? ''), `invoice:${id}`).slice(0, 32);
}

export function verifyInvoiceToken(invoiceId: unknown, token: unknown, secret: unknown): boolean {
  if (!invoiceId || !token || !secret) return false;
  const expected = invoiceToken(invoiceId, secret);
  return sameText(expected, token);
}

export function priceFor(priceList: unknown, kind: unknown): { kind: string; unit: string; amountCents: number; currency: string } | null {
  const rows = Array.isArray(priceList) ? (priceList as Array<Record<string, unknown>>) : [];
  const entry = rows.find((row) => row.kind === kind && row.active !== false);
  if (!entry) return null;
  return { kind: String(entry.kind), unit: String(entry.unit ?? ''), amountCents: Number(entry.amount_cents), currency: String(entry.currency || 'IDR') };
}

export function amountFor(lines: unknown, priceList: unknown): { amountCents: number; currency: string; priced: Array<Record<string, unknown>>; unpriced: Array<Record<string, unknown>> } {
  const priced = [];
  const unpriced = [];
  let amountCents = 0;
  let currency = 'IDR';
  for (const line of (Array.isArray(lines) ? (lines as Array<Record<string, unknown>>) : [])) {
    const price = priceFor(priceList, line.kind);
    if (!price) {
      unpriced.push({ ...line, reason: 'no price for this kind' });
      continue;
    }
    const quantity = Math.max(0, Number(line.quantity) || 0);
    const lineAmount = price.amountCents * quantity;
    amountCents += lineAmount;
    currency = price.currency;
    priced.push({
      kind: line.kind,
      unit: price.unit,
      quantity,
      amountCents: lineAmount,
      description: line.description || null
    });
  }
  return { amountCents, currency, priced, unpriced };
}

export function providerAmount(amountCents: unknown, currency = 'IDR'): number | null {
  if (String(currency || '').toUpperCase() !== 'IDR') return null;
  const cents = Number(amountCents);
  if (!Number.isFinite(cents) || cents < 100) return null;
  return Math.round(cents / 100);
}

export function paidAmountCents(grossAmount: unknown, currency = 'IDR'): number | null {
  const value = Number(grossAmount);
  if (!Number.isFinite(value)) return null;
  const unit = String(currency || '').toUpperCase();
  if (unit !== 'IDR' && unit !== 'USD') return null;
  return Math.round(value * 100);
}

export function providerOrderId(invoiceId: unknown, amountCents: unknown, currency = 'IDR', attempt = 1): string {
  const counted = Math.trunc(Number(attempt));
  const number = Number.isFinite(counted) && counted > 1 ? counted : 1;
  const retry = number > 1 ? `\u0000${number}` : '';
  const stamp = createHash('sha256')
    .update(`${invoiceId}\u0000${Number(amountCents) || 0}\u0000${currency || 'IDR'}${retry}`)
    .digest('hex')
    .slice(0, 10);
  const readableRaw = String(invoiceId || '').replace(/[^A-Za-z0-9._~-]+/g, '-').slice(0, 36);


  let readable = readableRaw;
  while (readable.startsWith('-') || readable.startsWith('.')) readable = readable.slice(1);
  while (readable.endsWith('-') || readable.endsWith('.')) readable = readable.slice(0, -1);
  return `oa-${stamp}-${readable}`.slice(0, 50);
}






export const PAY_LINK_EXPIRY = Object.freeze({ unit: 'hour', duration: 24 });

const EXPIRY_MS = Object.freeze({ second: 1000, minute: 60_000, hour: 3_600_000, day: 86_400_000 });

export function payLinkDeadline(now: number = Date.now()): string {
  const start = Number(now);
  const step = EXPIRY_MS[PAY_LINK_EXPIRY.unit] || EXPIRY_MS.hour;
  return new Date((Number.isFinite(start) ? start : Date.now()) + step * PAY_LINK_EXPIRY.duration).toISOString();
}






export function payLinkState(invoice: unknown, now: number = Date.now()): 'none' | 'unknown' | 'live' | 'expired' {
  if (!invoice) return 'none';
  const i = invoice as Record<string, unknown>;
  if (!i.pay_url) return 'none';
  const deadline = Date.parse(String(i.pay_url_expires_at || ''));
  if (!Number.isFinite(deadline)) return 'unknown';
  const at = Number(now);
  const moment = Number.isFinite(at) ? at : Date.now();
  return deadline > moment ? 'live' : 'expired';
}

export const SNAP_QRIS_ONLY_BELOW_CENTS = 10_000_000;




export function snapPaymentMethods(amountCents: unknown, currency = 'IDR', rail?: string): { chargeable: boolean; enabled: string[] | null; why: string } {
  const amount = Number(amountCents);
  const wanted = String(rail || '').trim().toLowerCase();

  if (wanted === 'card') {
    return { chargeable: true, enabled: ['credit_card'], why: 'the buyer chose a card; the fee rides along' };
  }
  if (wanted === 'qris') {
    return { chargeable: true, enabled: ['other_qris'], why: 'the buyer chose QRIS; no fixed fee' };
  }
  if (String(currency || '').toUpperCase() !== 'IDR') {
    return {
      chargeable: false,
      enabled: null,
      why: 'Midtrans charges rupiah only; an invoice in another currency needs a provider that settles it'
    };
  }
  if (!(amount >= 100)) {
    return { chargeable: false, enabled: null, why: 'a rupiah charge needs at least one whole rupiah' };
  }
  if (amount < SNAP_QRIS_ONLY_BELOW_CENTS) {
    return {
      chargeable: true,
      enabled: ['other_qris'],
      why: 'QRIS is the only method with no fixed fee, and a fixed fee would eat a small invoice'
    };
  }
  return { chargeable: true, enabled: null, why: 'the amount can carry a fixed fee, so the provider lists the methods' };
}












const SNAP_PRODUCTION_URL = 'https://app.midtrans.com/snap/v1/transactions';

const SNAP_ENVIRONMENTS: Record<string, string> = Object.freeze({
  production: SNAP_PRODUCTION_URL,
  sandbox: 'https://app.sandbox.midtrans.com/snap/v1/transactions'
});

export function snapUrlFor(environment: unknown): string {
  return SNAP_ENVIRONMENTS[String(environment || 'production')] ?? SNAP_PRODUCTION_URL;
}






export function snapChargeRequest(args: { orderId: unknown; amountCents: unknown; currency?: string; customerId?: unknown; enabled?: string[] | null; serverKey?: unknown; environment?: unknown; expiry?: unknown }): { url: string; method: string; headers: Record<string, string>; body: string } | null {
  const orderId = String(args.orderId ?? '');
  const amountCents = Number(args.amountCents);
  const currency = typeof args.currency === 'string' ? args.currency : 'IDR';
  const enabled = args.enabled ?? null;
  const environment = typeof args.environment === 'string' ? args.environment : 'production';
  const serverKey = String(args.serverKey ?? '');
  const gross = providerAmount(amountCents, currency);
  if (gross === null) return null;
  const request: Record<string, unknown> = {
    transaction_details: { order_id: orderId, gross_amount: gross },
    customer_details: { first_name: String(args.customerId ?? '').slice(0, 50) }
  };
  if (enabled) request.enabled_payments = enabled;
  if (args.expiry) request.expiry = args.expiry;
  return {
    url: snapUrlFor(environment),
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${serverKey}:`)}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(request)
  };
}







const SNAP_STATUS: Record<string, string> = Object.freeze({
  production: 'https://api.midtrans.com/v2',
  sandbox: 'https://api.sandbox.midtrans.com/v2'
});

function snapStatusUrl(environment: unknown, orderId: unknown): string {
  const base = SNAP_STATUS[String(environment || 'production')] || SNAP_STATUS.production;
  return `${base}/${encodeURIComponent(String(orderId || ''))}/status`;
}

function snapExpireUrl(environment: unknown, orderId: unknown): string {
  const base = SNAP_STATUS[String(environment || 'production')] || SNAP_STATUS.production;
  return `${base}/${encodeURIComponent(String(orderId || ''))}/expire`;
}

export function snapStatusRequest(args: { orderId: unknown; serverKey?: unknown; environment?: unknown }): { url: string; method: string; headers: Record<string, string> } | null {
  const orderId = String(args.orderId ?? '');
  if (!orderId) return null;
  const environment = typeof args.environment === 'string' ? args.environment : 'production';
  const serverKey = String(args.serverKey ?? '');
  return {
    url: snapStatusUrl(environment, orderId),
    method: 'GET',
    headers: {
      Authorization: `Basic ${btoa(`${serverKey}:`)}`,
      Accept: 'application/json'
    }
  };
}







export function providerSaysMissing(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false;
  return String((payload as Record<string, unknown>).status_code || '') === '404';
}






export function snapExpireRequest(args: { orderId: unknown; serverKey?: unknown; environment?: unknown }): { url: string; method: string; headers: Record<string, string> } | null {
  const orderId = String(args.orderId ?? '');
  if (!orderId) return null;
  const environment = typeof args.environment === 'string' ? args.environment : 'production';
  const serverKey = String(args.serverKey ?? '');
  return {
    url: snapExpireUrl(environment, orderId),
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${serverKey}:`)}`,
      Accept: 'application/json'
    }
  };
}






export function providerSettlement(payload: unknown): { settled: boolean; status: string; grossAmount: string; paymentType: string; transactionId: string } {
  if (!payload || typeof payload !== 'object') return { settled: false, status: '', grossAmount: '', paymentType: '', transactionId: '' };
  const record = payload as Record<string, unknown>;
  const status = String(record.transaction_status || '');
  const fraud = String(record.fraud_status === undefined ? 'accept' : record.fraud_status);
  const settled = status === 'settlement' || (status === 'capture' && (fraud === 'accept' || fraud === ''));
  return {
    settled,
    status,
    grossAmount: String(record.gross_amount === undefined ? '' : record.gross_amount),
    paymentType: String(record.payment_type === undefined ? '' : record.payment_type),
    transactionId: String(record.transaction_id === undefined ? '' : record.transaction_id)
  };
}





export function snapRedirect(response: unknown): { payUrl: string; token: string } | null {
  if (!response || typeof response !== 'object') return null;
  const record = response as Record<string, unknown>;
  const url = typeof record.redirect_url === 'string' ? record.redirect_url : '';
  const token = typeof record.token === 'string' ? record.token : '';
  if (!url || !token) return null;
  return { payUrl: url, token };
}

export function linesFromDeliveries(deliveries: unknown, kind: string = 'statement.client_month'): { lines: Array<Record<string, unknown>>; refused: Array<Record<string, unknown>> } {
  const seen = new Set<string>();
  const lines: Array<Record<string, unknown>> = [];
  const refused: Array<Record<string, unknown>> = [];
  for (const row of (Array.isArray(deliveries) ? deliveries as Array<Record<string, unknown>> : [])) {
    const client = String(row?.client || '').trim();
    const period = String(row?.period || '').trim();
    const portal = String(row?.portal || '').trim();
    if (!client || !period) {
      refused.push({ row, reason: 'a delivery without a client and a month cannot be billed' });
      continue;
    }
    const key = `${client}\u0000${portal}\u0000${period}`;
    if (seen.has(key)) {
      refused.push({ row, reason: `${client} ${period} is in the list twice; one client-month is one line` });
      continue;
    }
    seen.add(key);
    const pages = Number(row?.pages);
    lines.push({
      kind,
      quantity: 1,
      description: pages > 0 ? `${client} — ${period} (${pages} pages)` : `${client} — ${period}`
    });
  }
  return { lines, refused };
}





export function manualSettlement(invoice: Record<string, unknown> | null | undefined, args: { amountCents?: number | null; note?: string } = {}): { ok: boolean; why?: string } {
  if (!invoice) return { ok: false, why: 'no invoice to settle' };
  const status = String(invoice.status || '').toLowerCase();
  if (status === 'paid') return { ok: false, why: 'this invoice is already paid, and a paid invoice is terminal' };
  if (status !== 'open') return { ok: false, why: `only an open invoice can be settled, and this one is ${status || 'stateless'}` };
  const amountCents = args.amountCents ?? null;
  if (amountCents !== null && Number(amountCents) !== Number(invoice.amount_cents)) {
    return { ok: false, why: `the amount does not match the invoice: expected ${invoice.amount_cents}, got ${amountCents}` };
  }
  const text = String(args.note || '').trim();
  if (text.length < 3) return { ok: false, why: 'a manual settlement needs a note, so the ledger can be checked later' };
  return { ok: true };
}












export function secretShape(secret: unknown): string {
  const raw = secret === undefined || secret === null ? '' : String(secret);
  const outside = raw.replace(/[A-Za-z0-9_-]/g, '').length;
  const prefix = ['SB-Mid-server-', 'Mid-server-'].find((known) => raw.startsWith(known)) || 'not a provider key';
  return `${raw.length} chars, prefix ${prefix}, ${outside} outside the key alphabet`;
}








export function providerSignature(notification: Record<string, unknown> | null | undefined, serverKey: unknown): string {
  if (!notification || !serverKey) return '';
  const orderId = String(notification.order_id || '');
  const statusCode = String(notification.status_code || '');
  const grossAmount = String(notification.gross_amount || '');
  if (!orderId || !statusCode || !grossAmount) return '';
  return createHash('sha512').update(`${orderId}${statusCode}${grossAmount}${serverKey}`).digest('hex');
}







export function notificationSignatureValid(notification: Record<string, unknown> | null | undefined, serverKey: unknown): boolean {
  if (!notification || !serverKey) return false;
  const given = notification.signature_key ?? notification.signature;
  if (given === undefined || given === null || given === '') return false;
  return sameText(providerSignature(notification, serverKey), String(given));
}











export function needsClosing(invoice: { status?: string; paid_at?: string | null } | null | undefined): boolean {
  if (!invoice) return false;
  return invoice.status !== 'paid' || !invoice.paid_at;
}

export function notificationAcknowledged(outcome: { ok?: boolean; retry?: boolean } | null | undefined): boolean {
  if (!outcome) return false;
  if (outcome.ok) return true;
  return outcome.retry === false;
}

export function isSettled(notification: Record<string, unknown> | null | undefined): boolean {
  const status = String(notification?.transaction_status || notification?.status || '').toLowerCase();
  if (status === 'capture') {
    const fraud = String(notification?.fraud_status || '').toLowerCase();
    return fraud === '' || fraud === 'accept';
  }
  return status === 'settlement' || status === 'settled' || status === 'paid' || status === 'success';
}
