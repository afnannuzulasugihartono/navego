import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { siteRules } from '../helpers/site-headers.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const site = path.join(root, 'site');
const client = path.join(site, 'build', 'client');

const ROUTES = [
  '/', '/en.html', '/fitur.html', '/harga.html', '/unduh.html', '/masuk.html', '/panduan-mcp-chrome-login.html', '/docs.html',
  '/mcp.html', '/dukungan.html', '/privasi.html',
  '/syarat.html', '/akun.html', '/404.html', '/oauth/consent.html', '/dashboard.html',
  '/artikel.html', '/artikel/ai-browser-indonesia.html',
  '/bandingkan.html', '/changelog.html', '/faq.html', '/keamanan.html', '/metodologi.html'
];

const toFile = (route: string) => {
  if (route === '/') return 'index.html';
  return route.replace(/^\//, '');
};

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
let built: boolean | null = null;
const siteDir = path.join(root, 'site');

function buildSite() {
  if (built) return built;

  const quiet = (args: string[]) => {
    try {
      execFileSync(npm, args, { cwd: siteDir, stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' });
    } catch (error) {
      const failure = error as { stdout?: unknown; stderr?: unknown };
      const out = [failure.stdout, failure.stderr].filter(Boolean).map((b) => String(b)).join('\n');
      assert.fail(`npm ${args.join(' ')} failed:\n${out}`);
    }
  };
  if (!fs.existsSync(path.join(siteDir, 'node_modules'))) {
    quiet(['ci', '--ignore-scripts', '--no-audit', '--no-fund']);
  }
  quiet(['run', 'typecheck']);
  quiet(['run', 'build']);
  built = true;
  return built;
}

const readBuilt = (route: string) => fs.readFileSync(path.join(client, toFile(route)), 'utf8');

test('the build produces every prerendered route', () => {
  buildSite();
  for (const route of ROUTES) {
    assert.ok(fs.existsSync(path.join(client, toFile(route))), `build/client/${toFile(route)} exists`);
  }
});



test('every page carries exactly one h1', () => {
  buildSite();
  for (const route of ROUTES) {
    const html = readBuilt(route);
    const count = (html.match(/<h1[\s>]/g) || []).length;
    if (route === '/dashboard.html') {
      assert.equal(count, 0, '/dashboard.html ships the pre-session shell');
      assert.ok(html.includes('Memeriksa sesi'));
      continue;
    }
    assert.equal(count, 1, `${route} carries exactly one <h1>`);
  }
});

test('no i18n machinery ships in the build, and each page declares its own language', () => {
  buildSite();
  const expectedLang: Record<string, string> = {
    '/en.html': 'en',
    '/ar.html': 'ar',
    '/de.html': 'de',
    '/es.html': 'es',
    '/fr.html': 'fr',
    '/pt.html': 'pt'
  };
  for (const route of ROUTES) {
    const html = readBuilt(route);
    assert.equal(html.includes('data-i18n'), false, `${route} has no data-i18n`);
    assert.equal(html.includes('i18n.js'), false, `${route} does not reference i18n.js`);
    const lang = expectedLang[route] ?? 'id';
    assert.equal(new RegExp(`<html[^>]*lang="${lang}"`).test(html), true, `${route} declares lang="${lang}"`);
  }
  for (const route of ['/ar.html']) {
    const html = readBuilt(route);
    assert.equal(/<html[^>]*dir="rtl"/.test(html), true, `${route} is right to left`);
  }
  for (const route of ['/', '/en.html', '/ar.html', '/de.html', '/pt.html']) {
    const html = readBuilt(route);
    const alternates = (html.match(/rel="alternate"/g) || []).length;
    assert.equal(alternates, 8, `${route} names every locale plus x-default for search engines`);
  }
  for (const route of ROUTES) {
    const html = readBuilt(route);
    assert.equal(html.includes('id="main"'), true, `${route} carries the skip-link target`);
  }
});





test('every inline script is allowed by the CSP of the page it ships in', () => {
  buildSite();
  let checked = 0;
  for (const rule of siteRules()) {
    const policy = rule.headers['Content-Security-Policy'] || '';
    if (!policy) continue;
    const first = rule.paths[0];
    assert.ok(first, 'every CSP block names one path');
    const file = path.join(client, first === '/' ? 'index.html' : first.replace(/^\//, '').replace(/\.html$/, '') + '.html');
    assert.ok(fs.existsSync(file), `_headers names ${first} but ${path.basename(file)} was not built`);
    const allowed = new Set([...policy.matchAll(/'sha256-([^']+)'/g)].map((match) => match[1]));
    for (const match of fs.readFileSync(file, 'utf8').matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
      const script = match[1];
      if (script === undefined) continue;
      const hash = createHash('sha256').update(script, 'utf8').digest('base64');
      assert.ok(allowed.has(hash), `${first} carries an inline script its own CSP does not allow`);
      checked += 1;
    }
  }
  assert.ok(checked >= 16, `verified ${checked} inline scripts against their page CSP`);
});




const CLAIMS = {
  '/en.html': ['real browser', 'Commands into files', 'xlsx'],
  '/fitur.html': ['40', 'primitive', 'debugger'],
  '/harga.html': ['plan.usd-1', 'PayPal', 'Enterprise'],
  '/unduh.html': ['navego-update', 'chrome', 'SHA-256'],
  '/docs.html': ['browser_status', 'navego'],
  '/masuk.html': ['Lanjutkan dengan Google', 'Kirim tautan masuk'],
  '/mcp.html': ['navego', '40'],
  '/dukungan.html': ['Dukungan'],
  '/privasi.html': ['Kebijakan Privasi'],
  '/syarat.html': ['Syarat Layanan'],
  '/akun.html': ['Penyedia'],
  '/oauth/consent.html': ['Izin aplikasi'],
  '/dashboard.html': ['Memeriksa sesi'],
  '/404.html': ['Halaman ini tidak ada'],
  '/artikel.html': ['Artikel', 'AI yang mengenal browser'],
  '/artikel/ai-browser-indonesia.html': ['Navego', 'browser Anda'],
  '/bandingkan.html': ['WebDriver', 'canvas', 'Navego'],
  '/changelog.html': ['1.6.22', 'docs/releases'],
  '/faq.html': ['Apa itu Navego', 'Berapa harganya', 'PayPal'],
  '/keamanan.html': ['Tanpa eval', 'Kata sandi', 'SECURITY.md'],
  '/metodologi.html': ['Diukur, bukan diklaim', 'Google Docs', 'p50'],
  '/': ['Lihat harga', '578.104 byte']
};

for (const [route, needles] of Object.entries(CLAIMS)) {
  test(`${route} carries the claims the page exists to make`, () => {
    buildSite();
    const html = readBuilt(route);
    for (const needle of needles) {
      assert.ok(html.includes(needle), `${route} contains ${JSON.stringify(needle)}`);
    }
  });
}

test('_worker.js is compiled from the checked-in TypeScript source', () => {
  buildSite();
  const fromBuild = fs.readFileSync(path.join(client, '_worker.js'), 'utf8');
  assert.ok(fromBuild.includes('navego-billing'), 'the invoice proxy is intact');
  assert.ok(fromBuild.includes('/invoice'), 'the worker owns /invoice');
  assert.ok(fromBuild.includes('x-frame-options'), 'the page denies framing');
  assert.ok(fromBuild.includes('env.ASSETS') || fromBuild.includes('ASSETS.fetch'), 'everything else is the asset server');
  assert.ok(fs.existsSync(path.join(site, 'worker', '_worker.ts')), 'site/worker/_worker.ts is the source of truth');
  assert.equal(fs.existsSync(path.join(site, 'public', '_worker.js')), false, 'the hand-written twin is gone');
});



test('_headers covers every route, forbids inline scripts, denies framing everywhere', () => {
  buildSite();
  const rules = siteRules();
  const byPath = new Map<string, Record<string, string>>();
  for (const rule of rules) {
    const first = rule.paths[0];
    if (first !== undefined) byPath.set(first, rule.headers);
  }
  const variants = ROUTES.flatMap((route) => route === '/' ? ['/', '/index.html'] : [route, route.replace(/\.html$/, '')]);
  for (const variant of variants) {
    assert.ok(byPath.has(variant), `_headers carries the ${variant} block`);
  }
  for (const rule of rules) {
    const policy = rule.headers['Content-Security-Policy'] || '';
    if (!policy) continue;
    assert.equal(rule.headers['X-Frame-Options'], 'DENY', `${rule.paths[0]} denies framing`);
    assert.match(policy, /script-src 'self'(?=[ ;])/, `${rule.paths[0]} scripts from self`);
    assert.equal(policy.includes("script-src 'self' 'unsafe-inline'"), false, `${rule.paths[0]} carries no unsafe-inline in script-src`);
  }
});

test('every page that carries the header may prove and renew the session', () => {
  buildSite();
  for (const rule of siteRules()) {
    const policy = rule.headers['Content-Security-Policy'] || '';
    if (!policy) continue;
    assert.ok(policy.includes('connect-src'), `${rule.paths[0]} declares connect-src`);
    assert.match(policy, /connect-src[^;]*https:\/\/\*\.supabase\.co/, `${rule.paths[0]} blocks the session proof and the refresh call`);
    assert.match(policy, /script-src 'self'(?=[ ;])/, `${rule.paths[0]} keeps scripts on this origin`);
    assert.equal(policy.includes("script-src 'self' 'unsafe-inline'"), false, `${rule.paths[0]} keeps inline scripts out`);
  }
});




test('the client router answers every pretty URL, and the .html aliases are edge 301s', () => {
  buildSite();
  const assets = fs.readdirSync(path.join(client, 'assets'));
  const manifest = assets.find((f) => f.startsWith('manifest-') && f.endsWith('.js'));
  assert.ok(manifest, 'the build ships a router manifest');
  const source = fs.readFileSync(path.join(client, 'assets', manifest), 'utf8');
  const slugs = ['fitur', 'harga', 'unduh', 'docs', 'mcp', 'dukungan', 'bandingkan', 'changelog', 'faq', 'keamanan', 'metodologi', 'privasi', 'syarat', 'masuk', 'akun', 'dashboard', 'artikel', 'artikel/ai-browser-indonesia', 'oauth/consent'];
  for (const slug of slugs) {
    assert.ok(source.includes(`"path":"${slug}"`), `the router knows /${slug}`);
    assert.equal(source.includes(`"path":"${slug}.html"`), false, `/${slug}.html is an edge 301, not a client route`);
  }
  const worker = fs.readFileSync(path.join(client, '_worker.js'), 'utf8');
  assert.ok(worker.includes("endsWith('.html')") || worker.includes('endsWith(".html")'), 'the worker answers every .html path with a 301');
});

test('every CSP header value stays below Cloudflare\'s 2000-byte ceiling, one policy per path', () => {
  buildSite();
  const raw = fs.readFileSync(path.join(client, '_headers'), 'utf8');
  const values = [...raw.matchAll(/Content-Security-Policy: ([^\n]+)/g)].map((match) => match[1] ?? '');
  assert.ok(values.length > 0, 'the build emits CSP headers');
  for (const value of values) assert.ok(value.length <= 1900, `one CSP header is ${value.length} bytes, too long for Cloudflare`);

  let block = '';
  const seen = new Map<string, number>();
  for (const line of raw.split('\n')) {
    if (line.startsWith('/')) block = line.trim();
    if (line.trimStart().startsWith('Content-Security-Policy:')) seen.set(block, (seen.get(block) ?? 0) + 1);
  }
  for (const [pathname, count] of seen) assert.equal(count, 1, `${pathname} carries ${count} CSP headers`);
});

test('the sitemap names exactly the public routes (404, unknowns and the signed-in app screens are not in it)', () => {
  buildSite();
  const sitemap = fs.readFileSync(path.join(client, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => String(m[1]).replace('https://navego.pages.dev', ''));

  const expected = ['/en', '/en/harga', '/en/unduh', '/ar', '/es', '/fr', '/de', '/pt', '/fitur', '/harga', '/unduh', '/masuk', '/panduan-mcp-chrome-login', '/docs', '/mcp', '/dukungan', '/bandingkan', '/changelog', '/faq', '/keamanan', '/metodologi', '/privasi', '/syarat', '/artikel', '/artikel/ai-browser-indonesia', '/oauth/consent', '/'];
  assert.deepEqual([...locs].sort(), [...expected].sort());
});

test('no i18n or legacy machinery files ride along in the site source', () => {
  buildSite();
  const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);
  const files = walk(site).filter((f) => !f.includes(`${path.sep}node_modules${path.sep}`) && !f.includes(`${path.sep}build${path.sep}`) && !f.includes(`${path.sep}.react-router${path.sep}`));
  const banned = files.filter((f) => /i18n|palette\.js|reveal\.js|wayfind\.js/.test(path.basename(f)));
  assert.deepEqual(banned, [], 'no legacy machinery files');
});

test('no route carries a visual value in an inline style', () => {
  const appDir = path.join(site, 'app');
  const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);
  const offenders: string[] = [];
  for (const file of walk(appDir)) {
    if (!/\.(tsx|ts)$/.test(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    if (text.includes('style={{')) offenders.push(path.relative(root, file));
  }
  assert.deepEqual(offenders, [], 'every visual value comes from a class in brand.css backed by a token in tokens.css');
});

test('the decision register names values the shipping CSS carries', () => {
  const register = JSON.parse(fs.readFileSync(path.join(root, 'docs/decisions.json'), 'utf8'));
  const css = [
    fs.readFileSync(path.join(site, 'app/tokens.css'), 'utf8'),
    fs.readFileSync(path.join(site, 'app/brand.css'), 'utf8'),
  ].join('\n');
  const checks: Array<[string, string]> = [
    ['D02', '--text-xs: 0.75rem'],
    ['D03', '4rem'],
    ['D10', '--s-9: 6.5rem'],
    ['D11', '--gutter: 20px'],
    ['D14', '#f6f1e7'],
    ['D16', '--focus-ring: 2px solid var(--navy)'],
    ['D17', 'min-block-size: 2.75rem'],
    ['D19', '--radius: 16px'],
    ['D20', '0 1px 2px rgb(13 19 56 / 0.04)'],
  ];
  const byId = new Map<string, { decision: string }>(register.decisions.map((entry: { id: string; decision: string }) => [entry.id, entry]));
  for (const [id, value] of checks) {
    const decision = byId.get(id);
    assert.ok(decision, `${id} is in the register`);
    assert.ok(css.includes(value), `${id} names ${value}, which the shipping CSS does not carry`);
  }
});



test('the bar is never cut off, at any width', () => {
  const css = fs.readFileSync(path.join(site, 'app/brand.css'), 'utf8');
  assert.match(css, /\.header-inner > \* \{ min-width: 0; white-space: nowrap; \}/);
  assert.match(css, /\.brand \{[^}]*flex-shrink: 1;/);
  assert.match(css, /\.header-actions \{[^}]*flex-shrink: 0;/);
  assert.match(css, /\.header-actions \{[^}]*flex-wrap: wrap;/);
  assert.match(css, /\.site-header-row \{[^}]*flex-wrap: wrap;/);
  assert.match(css, /@media \(max-width: 400px\) \{/);
});



test('the small-screen menu is never cut off by the viewport or the consent banner', () => {
  const css = fs.readFileSync(path.join(site, 'app/brand.css'), 'utf8');
  assert.match(css, /\.nav-links \{[^}]*max-block-size: calc\(100dvh - 3\.25rem\);/);
  assert.match(css, /\.nav-links \{[^}]*overflow-y: auto;/);
  assert.match(css, /\.nav-links \{[^}]*overscroll-behavior: contain;/);
  const header = css.match(/\.site-header \{[^}]*z-index: (\d+);/);
  const banner = css.match(/\.consent-banner \{[^}]*z-index: (\d+);/);
  assert.ok(header?.[1] && banner?.[1], 'the header and the consent banner both declare a stacking order');
  assert.ok(Number(header[1]) > Number(banner[1]), 'the open menu paints above the consent banner');
});

test('no live surface names the product by the browser it drives', () => {
  const plugin = fs.readFileSync(path.join(site, 'public/chatgpt-plugin/ai-plugin.json'), 'utf8');
  assert.equal(/opera browser/i.test(plugin), false, 'the plugin manifest names the product, not one browser');
  const dashboard = fs.readFileSync(path.join(site, 'app/routes/dashboard.tsx'), 'utf8');
  assert.equal(/'opera'/.test(dashboard), false, 'a new device takes the browser family name');
});
