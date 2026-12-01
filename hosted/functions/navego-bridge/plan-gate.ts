// decisions.json -> hosted-plan-quota-01















import { DEFAULT_PLAN, planFor } from '../_shared/plans.ts';

const FIRM_FEATURES: Record<string, string> = Object.freeze({
  all: 'the whole-page map',
  statements: 'statement delivery'
});

export function planIsActive(status: unknown): boolean {
  return String(status || '') === 'active';
}

function firmOnlyMethods() {
  return [{ prefix: 'statement.', feature: 'statements' }];
}

function hasAllFeatures(plan: string): boolean {
  return planFor(plan).features.all === true;
}

interface CapabilityResult { ok: boolean; feature?: string }

export function capabilityAllowed(plan: unknown, method: unknown, params: unknown = {}): CapabilityResult {
  const p = (params && typeof params === 'object' ? params : {}) as Record<string, unknown>;
  const name = String(method ?? '');
  const mode = p.all === true && p.view === 'map';
  if (name === 'page.read' && mode) return { ok: hasAllFeatures(String(plan ?? DEFAULT_PLAN)), feature: 'all' };
  for (const { prefix, feature } of firmOnlyMethods()) {
    if (name.startsWith(prefix)) return { ok: hasAllFeatures(String(plan ?? DEFAULT_PLAN)), feature };
  }
  return { ok: true };
}




export function dailyQuota(plan: unknown, profileQuota?: unknown): number | null {
  if (typeof profileQuota === 'number' && Number.isFinite(profileQuota)) return profileQuota;
  return planFor(String(plan ?? DEFAULT_PLAN)).dailyQuota;
}

export interface PlanProfile { status?: unknown; plan?: unknown; dailyQuota?: unknown; usedToday?: unknown }
export interface GateCommand { method?: unknown; params?: unknown }

export function handshakeVerdict(profile: PlanProfile | null | undefined): { ok: true } | { ok: false; code: string; message: string } {
  if (!planIsActive(profile?.status)) {
    return { ok: false, code: 'PLAN_LIMIT_REACHED', message: `plan ${profile?.plan ?? 'plan.usd-1'} is not active for this account` };
  }
  return { ok: true };
}

export function quotaAllowance(plan: unknown, usedToday: unknown, profileQuota?: unknown): { ok: boolean; quota: number | null; used: number } {
  const quota = dailyQuota(plan, profileQuota);
  const used = Number(usedToday) || 0;
  if (quota === null) return { ok: true, quota: null, used };
  return { ok: used < quota, quota, used };
}

export function gateVerdict(profile: PlanProfile | null | undefined, command: GateCommand | null | undefined): { ok: true; plan: string; quota: number | null; used: number } | { ok: false; code: string; message: string } {
  const plan = String(profile?.plan ?? 'plan.usd-1');
  const standing = handshakeVerdict(profile);
  if (!standing.ok) return standing;

  const method = String(command?.method ?? '');
  const params = command?.params && typeof command.params === 'object' ? command.params : {};
  const capability = capabilityAllowed(plan, method, params);
  if (!capability.ok) {
    const feature = capability.feature ?? 'statements';
    return {
      ok: false,
      code: 'PLAN_LIMIT_REACHED',
      message: `${FIRM_FEATURES[feature] ?? feature} requires a paid plan; plan is ${plan}`
    };
  }
  const allowance = quotaAllowance(plan, profile?.usedToday, profile?.dailyQuota);
  if (!allowance.ok) {
    return {
      ok: false,
      code: 'PLAN_LIMIT_REACHED',
      message: `today's quota of ${allowance.quota} commands for ${plan} is used; resets tomorrow`
    };
  }
  return { ok: true, plan, quota: allowance.quota, used: allowance.used };
}
