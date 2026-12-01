// decisions.json -> site-install-cta-01, site-install-cta-02






















export const FUNNEL_ENDPOINT = 'https://nenmkmtvjremqphfqnfw.supabase.co/rest/v1/rpc/opera_funnel_record';
export const FUNNEL_KEY = 'sb_publishable_jAbS_QIQsmXQA-Rj8RWPcg_JVeBedJ6';

export type FunnelStep =
  | 'page.view'
  | 'install.view'
  | 'install.click'
  | 'plan.view'
  | 'buy.click'
  | 'pair.view'
  | 'pair.start'
  | 'pair.ok'
  | 'pair.fail'
  | 'ui.click'
  | 'ui.scroll'
  | 'ui.dwell';



export type FunnelActor = 'own' | 'crawler' | 'visitor';
export const OWN_CHECK_KEY = 'navego-own-check';
const BOT_UA = /bot|crawl|spider|slurp|gptbot|claudebot|ccbot|headless|playwright|puppeteer/i;

export const classifyActor = (env: { webDriver?: boolean | undefined; userAgent?: string | undefined; ownCheck?: string | null | undefined }): FunnelActor => {
  if (env.ownCheck === '1') return 'own';
  if (env.webDriver === true || BOT_UA.test(env.userAgent ?? '')) return 'crawler';
  return 'visitor';
};

const ID_KEY = 'navego-funnel-id';
const VIEW_KEY = 'navego-funnel-views';
const SENT_KEY = 'navego-funnel-sent';

type StoreLike = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
};



const globals = globalThis as {
  crypto?: { randomUUID?: () => string };
  localStorage?: StoreLike;
  location?: { pathname?: string; search?: string };
  navigator?: { webdriver?: boolean; userAgent?: string };
  fetch?: typeof fetch;
};

function store(): StoreLike | null {
  try {
    return globals.localStorage ?? null;
  } catch {
    return null;
  }
}

function readJson(key: string): Record<string, unknown> {
  try {
    const raw = store()?.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function writeJson(key: string, value: Record<string, unknown>) {
  try {
    store()?.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
}

export function funnelId(): string | null {
  const existing = store()?.getItem(ID_KEY);
  if (existing) return existing;
  let made: string | null = null;
  try {
    made = globals.crypto?.randomUUID?.() ?? null;
  } catch {
    made = null;
  }
  if (!made) {
    made = `anon-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
  try {
    store()?.setItem(ID_KEY, made);
  } catch {
    return null;
  }
  return made;
}

export function currentPath(): string {
  const pathname = globals.location?.pathname ?? '';
  return pathname || '/';
}

export type InstallSurface = 'landing' | 'download';

export function recordInstallView(surface: InstallSurface, path = currentPath()): void {
  track('install.view', { surface }, path);
}

export function recordInstallCopy(surface: InstallSurface): void {
  track('install.click', { browser: 'windows', artifact: 'powershell', surface });
}

const CLICK_LABELS = new Set(['hero-primary', 'hero-secondary', 'trust-link', 'pricing', 'header', 'footer']);
const SCROLL_DEPTHS = new Set([25, 50, 75, 100]);
const DWELL_BUCKETS = new Set([10, 30, 60, 120]);

export function trackUiClick(label: string, path = currentPath()): void {
  if (!CLICK_LABELS.has(label)) return;
  track('ui.click', { label }, path);
}

export function trackScroll(depth: number, path = currentPath()): void {
  if (!SCROLL_DEPTHS.has(depth)) return;
  track('ui.scroll', { depth }, path);
}

export function trackDwell(seconds: number, path = currentPath()): void {
  if (!DWELL_BUCKETS.has(seconds)) return;
  track('ui.dwell', { seconds }, path);
}

export function track(name: FunnelStep, meta: Record<string, unknown> = {}, path = currentPath()): void {
  try {
    const fetchFn = globals.fetch;
    if (!fetchFn) return;
    const anon = funnelId();
    const actor = classifyActor({
      webDriver: globals.navigator?.webdriver === true,
      userAgent: globals.navigator?.userAgent,
      ownCheck: store()?.getItem(OWN_CHECK_KEY) ?? null,
    });

    const stamp = `${name}:${path}`;
    const sent = readJson(SENT_KEY);
    const now = Date.now();
    const previous = Number(sent[stamp] ?? 0);
    if (Number.isFinite(previous) && now - previous < 3000) return;
    writeJson(SENT_KEY, { ...sent, [stamp]: now });
    void fetchFn(FUNNEL_ENDPOINT, {
      method: 'POST',
      headers: { apikey: FUNNEL_KEY, authorization: `Bearer ${FUNNEL_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ p_name: name, p_path: path, p_anon: anon, p_meta: { ...meta, actor } }),
      keepalive: true
    }).catch(() => null);
  } catch {
    return;
  }
}



export function trackView(path = currentPath()): void {
  const views = readJson(VIEW_KEY);
  const last = Number(views[path] ?? 0);
  const now = Date.now();
  if (Number.isFinite(last) && now - last < 30 * 60 * 1000) return;
  writeJson(VIEW_KEY, { ...views, [path]: now });
  track('page.view', { path }, path);
  if (path === '/') recordInstallView('landing', path);
  if (path === '/unduh') recordInstallView('download', path);
  if (path === '/harga') track('plan.view', {}, path);
}
