export type SiteEnvironment = 'production' | 'development';

interface BuildEnv {
  VITE_NAVEGO_ENV?: string;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
}

interface SiteConfig {
  readonly name: SiteEnvironment;
  readonly siteOrigin: string;
  readonly supabaseUrl: string;
  readonly supabaseAnonKey: string;
}

const PRODUCTION: SiteConfig = Object.freeze({
  name: 'production',
  siteOrigin: 'https://navego.pages.dev',
  supabaseUrl: 'https://nenmkmtvjremqphfqnfw.supabase.co',
  supabaseAnonKey: 'sb_publishable_jAbS_QIQsmXQA-Rj8RWPcg_JVeBedJ6'
});

const buildEnv: BuildEnv = ((import.meta as ImportMeta & { env?: BuildEnv }).env ?? {});

export function siteConfigFor(env: BuildEnv): SiteConfig {
  const named = String(env.VITE_NAVEGO_ENV ?? '').trim().toLowerCase();
  if (named === '' || named === 'production') return PRODUCTION;
  if (named !== 'development' && named !== 'dev') {
    throw new Error(`VITE_NAVEGO_ENV must be production or development, got: ${named}`);
  }
  const supabaseUrl = String(env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const supabaseAnonKey = String(env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('a development site build needs VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY so development never writes to the production project');
  }
  return Object.freeze({
    name: 'development',
    siteOrigin: 'https://dev.navego.pages.dev',
    supabaseUrl,
    supabaseAnonKey
  });
}

export const SITE_CONFIG: SiteConfig = siteConfigFor(buildEnv);
export const SITE_ENVIRONMENT: SiteEnvironment = SITE_CONFIG.name;
export const SITE_ORIGIN = SITE_CONFIG.siteOrigin;
export const SUPABASE_URL = SITE_CONFIG.supabaseUrl;
export const PUBLISHABLE_KEY = SITE_CONFIG.supabaseAnonKey;
export const REST = `${SUPABASE_URL}/rest/v1`;
export const AUTH_HOST = `${SUPABASE_URL}/auth/v1`;
export const BILLING = `${SUPABASE_URL}/functions/v1/navego-billing`;
export const UPDATE_BASE = `${SUPABASE_URL}/functions/v1/navego-update`;
export const UPDATE_FN = UPDATE_BASE;
export const FEEDBACK = `${SUPABASE_URL}/functions/v1/navego-feedback`;
export const FUNNEL_ENDPOINT = `${REST}/rpc/opera_funnel_record`;
export const FUNNEL_KEY = PUBLISHABLE_KEY;
export const EXTENSION_ID = 'ofgemipoobcnbjkfanmofjbdonjapmgl';
