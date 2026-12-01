













export const ACTION_RAMP_MS = [25, 50, 100, 200, 400];

export function pollDelays(deadlineMs: number, elapsedMs: number = 0) {
  const budget = deadlineMs - elapsedMs;
  const delays: number[] = [];
  let used = 0;
  for (let i = 0; ; i += 1) {
    const d = ACTION_RAMP_MS[Math.min(i, ACTION_RAMP_MS.length - 1)] ?? 400;
    if (used + d > budget) break;
    delays.push(d);
    used += d;
  }
  return delays;
}

interface ResolveSnapshot {
  present?: unknown;
  ambiguous?: unknown;
  masked?: unknown;
  actionable?: unknown;
}

export function classifyResolve(state: ResolveSnapshot | null | undefined): 'ready' | 'not-found' | 'not-actionable' | 'ambiguous' {
  if (!state || state.present !== true) return 'not-found';
  if (state.ambiguous === true) return 'ambiguous';
  if (state.masked === true) return 'ready';
  return state.actionable === true ? 'ready' : 'not-actionable';
}

export function makeNotReady(reason: string, waitedMs: number, hint?: unknown, candidates?: unknown, refState?: unknown) {
  const err: { code: string; reason: string; waitedMs: number; hint?: unknown; candidates?: unknown; refState?: unknown } = { code: 'TARGET_NOT_READY', reason, waitedMs, hint };
  if (reason === 'ambiguous' && candidates) err.candidates = candidates;

  if (refState) err.refState = refState;
  return err;
}

export function attachResolution(envelope: Record<string, unknown> | null | undefined, { attempts, waitedMs, healed, verified }: { attempts: number; waitedMs: number; healed: boolean; verified?: boolean | undefined }) {
  const resolved: { attempts: number; waitedMs: number; healed: boolean; verified?: boolean | undefined } = { attempts, waitedMs, healed };
  if (verified !== undefined) resolved.verified = verified;
  return { ...envelope, resolved };
}
