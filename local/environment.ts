export type NavegoEnvironment = 'production' | 'development';

export interface LocalEnvironment {
  readonly name: NavegoEnvironment;
  readonly supabaseProjectRef: string;
  readonly supabaseUrl: string;
  readonly siteOrigin: string;
  readonly bridgeUrl: string;
  readonly hostedMcpUrl: string;
  readonly authorizeUrl: string;
  readonly tokenUrl: string;
  readonly billingUrl: string;
  readonly updateBaseUrl: string;
  readonly ocrUrl: string;
  readonly oauthClientId: string;
}

export const PRODUCTION_ENVIRONMENT: LocalEnvironment = Object.freeze({
  name: 'production',
  supabaseProjectRef: 'nenmkmtvjremqphfqnfw',
  supabaseUrl: 'https://nenmkmtvjremqphfqnfw.supabase.co',
  siteOrigin: 'https://navego.pages.dev',
  bridgeUrl: 'https://nenmkmtvjremqphfqnfw.supabase.co/functions/v1/navego-bridge',
  hostedMcpUrl: 'https://nenmkmtvjremqphfqnfw.supabase.co/functions/v1/navego-mcp',
  authorizeUrl: 'https://nenmkmtvjremqphfqnfw.supabase.co/auth/v1/oauth/authorize',
  tokenUrl: 'https://nenmkmtvjremqphfqnfw.supabase.co/auth/v1/oauth/token',
  billingUrl: 'https://nenmkmtvjremqphfqnfw.supabase.co/functions/v1/navego-billing',
  updateBaseUrl: 'https://nenmkmtvjremqphfqnfw.supabase.co/functions/v1/navego-update',
  ocrUrl: 'https://nenmkmtvjremqphfqnfw.supabase.co/functions/v1/navego-ocr',
  oauthClientId: 'bbc5eb76-f385-435b-8b13-8e339b45e633'
});

const trimSlash = (value: string): string => value.replace(/\/+$/, '');

export function localEnvironment(env: NodeJS.ProcessEnv = process.env): LocalEnvironment {
  const named = String(env.NAVEGO_ENV ?? '').trim().toLowerCase();
  if (named === '' || named === 'production') return PRODUCTION_ENVIRONMENT;
  if (named !== 'development' && named !== 'dev') {
    throw new Error(`NAVEGO_ENV must be production or development, got: ${named}`);
  }
  const supabaseUrl = trimSlash(String(env.NAVEGO_SUPABASE_URL ?? '').trim());
  if (!supabaseUrl) {
    throw new Error('NAVEGO_ENV=development needs NAVEGO_SUPABASE_URL so the local driver never talks to the production project');
  }
  let parsed: URL;
  try {
    parsed = new URL(supabaseUrl);
  } catch {
    throw new Error(`NAVEGO_SUPABASE_URL must be an https URL: ${supabaseUrl}`);
  }
  if (parsed.protocol !== 'https:') throw new Error(`NAVEGO_SUPABASE_URL must use https: ${supabaseUrl}`);
  const projectRef = parsed.hostname.split('.')[0] ?? '';
  const siteOrigin = trimSlash(String(env.NAVEGO_SITE_ORIGIN ?? '').trim() || 'https://dev.navego.pages.dev');
  const functions = `${supabaseUrl}/functions/v1`;
  return Object.freeze({
    name: 'development',
    supabaseProjectRef: projectRef,
    supabaseUrl,
    siteOrigin,
    bridgeUrl: `${functions}/navego-bridge`,
    hostedMcpUrl: `${functions}/navego-mcp`,
    authorizeUrl: `${supabaseUrl}/auth/v1/oauth/authorize`,
    tokenUrl: `${supabaseUrl}/auth/v1/oauth/token`,
    billingUrl: `${functions}/navego-billing`,
    updateBaseUrl: `${functions}/navego-update`,
    ocrUrl: `${functions}/navego-ocr`,
    oauthClientId: String(env.NAVEGO_OAUTH_CLIENT_ID ?? '').trim() || PRODUCTION_ENVIRONMENT.oauthClientId
  });
}

export const LOCAL_ENVIRONMENT_DEFAULT = PRODUCTION_ENVIRONMENT;
