













import { DEPOSIT_KIND, quotePlan } from './wallet.ts';

export interface WalletDeps {
  owner(body: Record<string, unknown>): Promise<string | null>;
  prices(): Promise<unknown[]>;
  balance(owner: string): Promise<number>;
  available(owner: string): Promise<number>;
  history(owner: string): Promise<unknown[]>;
  depositTopUp(owner: string): Promise<Record<string, unknown>>;
  reserve(request: ReserveRequest): Promise<ReserveOutcome>;
  settle(request: SettleRequest): Promise<SettleOutcome>;
  refund(request: RefundRequest): Promise<SettleOutcome>;
}

export interface ReserveRequest {
  owner: string;
  kind?: string | undefined;
  amountCents?: number | undefined;
  actionsPlanned: number;
}

export interface ReserveOutcome {
  ok: boolean;
  why?: string;
  availableCents?: number;
  [key: string]: unknown;
}

export interface SettleRequest {
  owner: string;
  reservationId: string;
  artifactHash: string;
  actionsActual: number | null;
}

export interface RefundRequest {
  owner: string;
  reservationId: string;
  reason: string | null;
}

export interface SettleOutcome {
  ok: boolean;
  why?: string;
  [key: string]: unknown;
}

const SHA256_HEX = /^[0-9a-f]{64}$/;
const RESERVATION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const WALLET_ACTIONS = Object.freeze([
  'wallet-balance',
  'wallet-history',
  'wallet-quote',
  'wallet-deposit',
  'task-reserve',
  'task-settle',
  'task-refund'
]);

export function isWalletAction(action: unknown): boolean {
  return WALLET_ACTIONS.includes(String(action || ''));
}

function refusal(why: string, extra: Record<string, unknown> = {}): { status: number; body: Record<string, unknown> } {
  return { status: 409, body: { ok: false, why, ...extra } };
}





export async function handleWalletAction(action: unknown, body: Record<string, unknown>, deps: WalletDeps) {
  const owner = await deps.owner(body);
  if (!owner) {
    return { status: 401, body: { ok: false, why: 'sign in, or pair a device, before using a wallet' } };
  }
  const prices = async () => await deps.prices();
  if (action === 'wallet-balance') {
    const [balanceCents, availableCents] = await Promise.all([deps.balance(owner), deps.available(owner)]);
    return { status: 200, body: { ok: true, balanceCents, availableCents, currency: 'IDR' } };
  }
  if (action === 'wallet-history') {
    const entries = await deps.history(owner);
    return { status: 200, body: { ok: true, entries } };
  }
  if (action === 'wallet-quote') {
    const quote = quotePlan(body.plan as Record<string, unknown> | null | undefined, await prices());
    if (!quote.ok) return refusal(String(quote.why ?? 'no-price'), { quote });
    const availableCents = await deps.available(owner);
    return { status: 200, body: { ok: true, quote, availableCents } };
  }
  if (action === 'wallet-deposit') {
    const opened = await deps.depositTopUp(owner);
    return { status: 200, body: { ok: true, ...opened, kind: DEPOSIT_KIND } };
  }
  if (action === 'task-reserve') {
    const quote = quotePlan(body.plan as Record<string, unknown> | null | undefined, await prices());
    if (!quote.ok) return refusal(String(quote.why ?? 'no-price'), { quote });
    const reserved = await deps.reserve({
      owner,
      kind: quote.kind,
      amountCents: quote.amountCents,
      actionsPlanned: Math.max(1, Number(quote.stepsPerChunk ?? 0))
    });
    if (!reserved.ok && reserved.why === 'insufficient') {
      return { status: 402, body: { ok: false, why: 'insufficient', quote, availableCents: reserved.availableCents } };
    }
    if (!reserved.ok) return refusal(String(reserved.why ?? 'reserve-failed'), { quote });
    return { status: 200, body: { ok: true, reservation: reserved, quote } };
  }
  if (action === 'task-settle') {
    const reservationId = String(body.reservation_id || '');
    const artifactHash = String(body.artifact_hash || '').toLowerCase();
    if (!RESERVATION_ID.test(reservationId)) return { status: 400, body: { ok: false, why: 'bad-reservation-id' } };
    if (!SHA256_HEX.test(artifactHash)) return { status: 400, body: { ok: false, why: 'bad-artifact-hash' } };

    const actionsActual = Number.isInteger(body.actions_actual) ? Number(body.actions_actual) : null;
    const settled = await deps.settle({
      owner,
      reservationId,
      artifactHash,
      actionsActual
    });
    if (!settled.ok) return refusal(String(settled.why ?? 'settle-failed'));
    return { status: 200, body: { ...settled, ok: true } };
  }
  const reservationId = String(body.reservation_id || '');
  if (!RESERVATION_ID.test(reservationId)) return { status: 400, body: { ok: false, why: 'bad-reservation-id' } };
  const refunded = await deps.refund({ owner, reservationId, reason: String(body.reason || '').slice(0, 200) || null });
  if (!refunded.ok) return refusal(String(refunded.why ?? 'refund-failed'));
  return { status: 200, body: { ...refunded, ok: true } };
}
