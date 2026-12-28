// decisions.json -> extension-bridge-url-migration-01










export const SUPABASE_PROJECT_REF = 'nenmkmtvjremqphfqnfw';
const SUPABASE_URL = `https://${SUPABASE_PROJECT_REF}.supabase.co`;
export const DEFAULT_BRIDGE_URL = `${SUPABASE_URL}/functions/v1/navego-bridge`;





const PREDECESSOR_BRIDGE_SLUG = 'opera-agent-bridge';
const CURRENT_BRIDGE_SLUG = DEFAULT_BRIDGE_URL.slice(DEFAULT_BRIDGE_URL.lastIndexOf('/') + 1);

export function normalizeBridgeUrl(bridgeUrl: string): string {
  let url: URL;
  try {
    url = new URL(bridgeUrl);
  } catch {
    return bridgeUrl;
  }
  if (!url.pathname.endsWith(`/${PREDECESSOR_BRIDGE_SLUG}`)) return bridgeUrl;
  const rewrittenPath = `${url.pathname.slice(0, -PREDECESSOR_BRIDGE_SLUG.length)}${CURRENT_BRIDGE_SLUG}`;
  const pathStart = bridgeUrl.indexOf(url.pathname);
  return `${bridgeUrl.slice(0, pathStart)}${rewrittenPath}${bridgeUrl.slice(pathStart + url.pathname.length)}`;
}

export const BILLING_URL = `${SUPABASE_URL}/functions/v1/navego-billing`;
export const LISTEN_BASE_URL = `${SUPABASE_URL}/functions/v1/navego-listen`;
export const UPDATE_BASE_URL = `${SUPABASE_URL}/functions/v1/navego-update`;
export const CONSENT_CONFIG_URL = `${SUPABASE_URL}/functions/v1/navego-auth/config`;






const EDGE_REGION = 'ap-southeast-1';

export function socketUrl(bridgeUrl: string | undefined) {
  const raw = String(bridgeUrl || '').trim();
  if (!raw) return '';
  const convert = raw.startsWith('wss://')
    ? raw
    : raw.startsWith('https://')
      ? `wss://${raw.slice('https://'.length)}`
      : raw.startsWith('http://')
        ? `ws://${raw.slice('http://'.length)}`
        : raw;
  const separator = convert.includes('?') ? '&' : '?';
  return `${convert}${separator}forceFunctionRegion=${EDGE_REGION}`;
}

export const SITE_ORIGIN = 'https://navego.pages.dev';
export const DEVELOPMENT_SITE_ORIGIN = 'https://dev.navego.pages.dev';
export const SITE_ORIGINS = Object.freeze([SITE_ORIGIN, DEVELOPMENT_SITE_ORIGIN]);
