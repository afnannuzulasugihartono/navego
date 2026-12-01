













export const ACTION_CAP = 10;
const BATCH_SIZE = 10;
export const HOLD_MS = 30 * 60 * 1000;
export const DEPOSIT_KIND = 'wallet.deposit';

export interface PriceRow {
  kind: string;
  amount_cents?: number;
  amountCents?: number;
  currency?: string;
}

export interface Plan {
  artifact?: string;
  estSteps?: number;
  steps?: number;
  items?: number;
}

export interface ClassifySingle {
  ok: true;
  mode: 'single';
  kind: string;
  items: 1;
  chunks: 1;
  stepsPerChunk: number;
  why?: undefined;
  steps?: undefined;
}

export interface ClassifyBatch {
  ok: true;
  mode: 'batch';
  kind: string;
  items: number;
  chunks: number;
  stepsPerChunk: number;
  why?: undefined;
  steps?: undefined;
}

export interface ClassifyFailure {
  ok: false;
  why?: string;
  kind?: undefined;
  items?: undefined;
  chunks?: number;
  stepsPerChunk?: number;
  mode?: undefined;
  steps?: number;
}

export type ClassifyResult = ClassifySingle | ClassifyBatch | ClassifyFailure;

export const SINGLE_KIND: Readonly<Record<string, string>> = Object.freeze({ page: 'task.simple', document: 'task.report' });

function wholeNumber(value: unknown): number | null {
  return Number.isInteger(value) && Number(value) >= 0 ? Number(value) : null;
}

function unitPrice(prices: unknown, kind: string | undefined): { amountCents: number; currency: string } | null {
  const rows: PriceRow[] = Array.isArray(prices) ? (prices as PriceRow[]) : [];
  const row = rows.find((entry) => entry && entry.kind === kind);
  if (!row) return null;
  const amount = Number(row.amount_cents ?? row.amountCents);
  if (!Number.isInteger(amount) || amount <= 0) return null;
  return { amountCents: amount, currency: row.currency || 'IDR' };
}





export function classifyPlan(plan: Plan | null | undefined): ClassifyResult {
  if (!plan || typeof plan !== 'object') return { ok: false, why: 'no-plan' };
  const artifact = plan.artifact;
  const estSteps = wholeNumber(plan.estSteps ?? plan.steps);
  if (estSteps === null) return { ok: false, why: 'no-step-estimate' };
  if (artifact === 'list') {
    const items = wholeNumber(plan.items);
    if (items === null || items < 1) return { ok: false, why: 'no-item-count' };
    const chunks = Math.ceil(items / BATCH_SIZE);
    const stepsPerChunk = Math.ceil(estSteps / chunks);
    if (stepsPerChunk > ACTION_CAP) return { ok: false, why: 'steps-per-chunk-over-cap', chunks, stepsPerChunk };
    return { ok: true, mode: 'batch', kind: 'task.batch_item', items, chunks, stepsPerChunk };
  }
  const kind = SINGLE_KIND[artifact ?? ''];
  if (!kind) return { ok: false, why: 'unknown-artifact' };
  if (estSteps > ACTION_CAP) return { ok: false, why: 'steps-over-cap', steps: estSteps };
  return { ok: true, mode: 'single', kind, items: 1, chunks: 1, stepsPerChunk: estSteps };
}

export function quotePlan(plan: Plan | null | undefined, prices: unknown) {
  const shape = classifyPlan(plan);
  if (!shape.ok) return shape;
  const okShape = shape as Extract<ClassifyResult, { ok: true }>;
  const price = unitPrice(prices, okShape.kind);
  if (!price) return { ok: false, why: 'no-price', kind: shape.kind };
  const amountCents = okShape.mode === 'batch' ? price.amountCents * (okShape.items ?? 0) : price.amountCents;
  return {
    ok: true,
    mode: okShape.mode,
    kind: okShape.kind,
    items: okShape.items,
    chunks: okShape.chunks,
    stepsPerChunk: okShape.stepsPerChunk,
    amountCents,
    currency: price.currency
  };
}





export function splitBatch(items: unknown): number[] {
  const total = wholeNumber(items);
  if (total === null || total < 1) return [];
  const chunks: number[] = [];
  for (let left = total; left > 0; left -= BATCH_SIZE) chunks.push(Math.min(BATCH_SIZE, left));
  return chunks;
}
