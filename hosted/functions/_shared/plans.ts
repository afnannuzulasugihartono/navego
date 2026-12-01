// decisions.json -> hosted-paypal-price-01














export interface PlanFeatures {
  all: boolean;
  statement: boolean;
  vm: boolean;
  remoteDrive: boolean;
}

export interface PlanDefinition {
  priceCents: number;
  dailyQuota: number | null;
  sessionAllowance: number;
  rpm: number | null;
  features: PlanFeatures;
}

export const PLANS: Readonly<Record<string, Readonly<PlanDefinition>>> = Object.freeze({
  'plan.usd-1': Object.freeze({
    priceCents: 100,
    dailyQuota: 1000,
    sessionAllowance: 50,
    rpm: null,
    features: Object.freeze({ all: false, statement: false, vm: false, remoteDrive: false })
  }),
  'plan.usd-3': Object.freeze({
    priceCents: 300,
    dailyQuota: 3000,
    sessionAllowance: 50,
    rpm: null,
    features: Object.freeze({ all: false, statement: false, vm: false, remoteDrive: false })
  }),
  'plan.usd-5': Object.freeze({
    priceCents: 500,
    dailyQuota: 5000,
    sessionAllowance: 50,
    rpm: null,
    features: Object.freeze({ all: false, statement: false, vm: false, remoteDrive: false })
  }),
  'plan.usd-7': Object.freeze({
    priceCents: 700,
    dailyQuota: 7000,
    sessionAllowance: 50,
    rpm: null,
    features: Object.freeze({ all: false, statement: false, vm: false, remoteDrive: false })
  }),
  'plan.usd-9': Object.freeze({
    priceCents: 900,
    dailyQuota: 9000,
    sessionAllowance: 50,
    rpm: null,
    features: Object.freeze({ all: false, statement: false, vm: false, remoteDrive: false })
  }),
  'plan.usd-17': Object.freeze({
    priceCents: 1700,
    dailyQuota: 17000,
    sessionAllowance: 500,
    rpm: null,
    features: Object.freeze({ all: true, statement: true, vm: true, remoteDrive: true })
  }),
  'plan.usd-33': Object.freeze({
    priceCents: 3300,
    dailyQuota: null,
    sessionAllowance: 500,
    rpm: null,
    features: Object.freeze({ all: true, statement: true, vm: true, remoteDrive: true })
  })
});

export const DEFAULT_PLAN = 'plan.usd-1';
export type PlanName = keyof typeof PLANS | (string & {});

export function planFor(name: string): PlanDefinition {
  const plan = PLANS[name] ?? PLANS[DEFAULT_PLAN];
  if (!plan) throw new Error('the default plan definition is missing');
  return plan;
}

export function planPriceCents(name: string): number {
  const plan = PLANS[name];
  if (!plan) throw new Error(`unknown plan ${name}`);
  return plan.priceCents;
}

export function allowsFeature(name: string, feature: keyof PlanFeatures): boolean {
  return planFor(name).features[feature] === true;
}

export function planQuota(name: string): number | null {
  return planFor(name).dailyQuota;
}

export function planRPM(name: string): number | null {
  return planFor(name).rpm;
}
