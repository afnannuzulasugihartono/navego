import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readBuilt } from '../helpers/built-site.ts';
import { INDEX_ROBOTS, NOINDEX_ROBOTS, robotsFor, seoMeta } from '../../site/app/lib/seo.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const site = path.join(root, 'site');

const PUBLIC_PAGES = [
  'index.html',
  'en.html',
  'pt.html',
  'de.html',
  'fr.html',
  'es.html',
  'ar.html',
  'fitur.html',
  'harga.html',
  'en/harga.html',
  'unduh.html',
  'en/unduh.html',
  'masuk.html',
  'panduan-mcp-chrome-login.html',
  'docs.html',
  'mcp.html',
  'dukungan.html',
  'bandingkan.html',
  'changelog.html',
  'faq.html',
  'keamanan.html',
  'metodologi.html',
  'privasi.html',
  'syarat.html',
  'artikel.html',
  'artikel/ai-browser-indonesia.html',
  '404.html'
];

type Json = Record<string, unknown>;

const asRecord = (value: unknown): Json => (typeof value === 'object' && value !== null ? value as Json : {});
const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function jsonLdBlocks(html: string): Json[] {
  const blocks: Json[] = [];
  for (const match of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    blocks.push(asRecord(JSON.parse(match[1] ?? '{}')));
  }
  return blocks;
}

function hasType(block: Json, type: string): boolean {
  const value = block['@type'];
  return value === type || (Array.isArray(value) && value.includes(type));
}

function firstWithType(html: string, type: string): Json | undefined {
  return jsonLdBlocks(html).find((block) => hasType(block, type));
}

function graphTypes(block: Json): string[] {
  return asArray(block['@graph']).flatMap((node) => {
    const record = asRecord(node);
    const value = record['@type'];
    return typeof value === 'string' ? [value] : asArray(value).filter((item): item is string => typeof item === 'string');
  });
}

function metaContent(html: string, attribute: string, name: string): string | undefined {
  const tag = html.match(new RegExp(`<meta[^>]*${attribute}="${name}"[^>]*>`))?.[0];
  return tag?.match(/content="([^"]*)"/)?.[1];
}

test('every public page emits one shared Organization and WebSite graph with schema.org context', () => {
  for (const page of PUBLIC_PAGES) {
    const html = readBuilt(page);
    const blocks = jsonLdBlocks(html);
    assert.ok(blocks.length > 0, `${page} carries structured data`);
    for (const block of blocks) {
      assert.equal(block['@context'], 'https://schema.org', `${page} uses the schema.org vocabulary`);
      assert.equal(JSON.stringify(block).includes('aggregateRating'), false, `${page} invents no aggregate rating`);
    }
    const graphs = blocks.filter((block) => graphTypes(block).includes('Organization') && graphTypes(block).includes('WebSite'));
    assert.equal(graphs.length, 1, `${page} carries exactly one Organization and WebSite graph`);
    const graph = asArray(graphs[0]?.['@graph']).map(asRecord);
    const organization = graph.find((node) => hasType(node, 'Organization'));
    const website = graph.find((node) => hasType(node, 'WebSite'));
    assert.equal(organization?.name, 'Navego', `${page} names the organization`);
    assert.equal(website?.name, 'Navego', `${page} names the website`);
    assert.match(JSON.stringify(organization?.sameAs), /github\.com\/afnannuzulasugihartono\/navego/, `${page} points at the repository`);
    assert.match(JSON.stringify(organization?.sameAs), /npmjs\.com\/package\/navego/, `${page} points at the npm package`);
  }
});

test('production pages carry indexable robots and complete social metadata, while 404 is noindex', () => {
  const home = readBuilt('index.html');
  assert.equal(metaContent(home, 'name', 'robots'), INDEX_ROBOTS);
  assert.equal(metaContent(home, 'name', 'author'), 'Navego');
  assert.equal(metaContent(home, 'property', 'og:image:type'), 'image/png');
  assert.ok(metaContent(home, 'name', 'twitter:image:alt')?.includes('Navego'));
  const notFound = readBuilt('404.html');
  assert.equal(metaContent(notFound, 'name', 'robots'), NOINDEX_ROBOTS);
  assert.equal(robotsFor('development'), NOINDEX_ROBOTS);
});

test('structured data matches the visible FAQ, offers, steps, and article dates', () => {
  const faqHtml = readBuilt('faq.html');
  const faq = firstWithType(faqHtml, 'FAQPage');
  assert.ok(faq, 'FAQ page carries FAQPage JSON-LD');
  const faqEntities = asArray(faq?.mainEntity).map(asRecord);
  assert.equal(faqEntities.length, 12, 'every visible FAQ entry is in the structured data');
  assert.equal(faqEntities[0]?.name, 'Apa itu Navego, satu kalimat?');
  assert.ok(faqHtml.includes('Apa itu Navego, satu kalimat?'));

  const hargaHtml = readBuilt('harga.html');
  const hargaFaq = firstWithType(hargaHtml, 'FAQPage');
  assert.equal(asArray(hargaFaq?.mainEntity).length, 6, 'pricing Q&A is structured');
  const product = firstWithType(hargaHtml, 'Product');
  const aggregate = asRecord(product?.offers);
  assert.equal(aggregate['@type'], 'AggregateOffer');
  assert.equal(aggregate.lowPrice, 1);
  assert.equal(aggregate.highPrice, 33);
  assert.equal(aggregate.priceCurrency, 'USD');
  const hargaFaqEntities = asArray(hargaFaq?.mainEntity).map(asRecord);
  assert.equal(hargaFaqEntities[0]?.name, 'Plan, bukan langganan');

  const enHtml = readBuilt('en.html');
  const enApp = firstWithType(enHtml, 'SoftwareApplication');
  assert.equal(asRecord(enApp?.offers).price, 1);
  assert.equal(asRecord(enApp?.offers).priceCurrency, 'USD');
  assert.equal(asArray(firstWithType(enHtml, 'FAQPage')?.mainEntity).length, 5);

  const guideHtml = readBuilt('panduan-mcp-chrome-login.html');
  const guideHowTo = firstWithType(guideHtml, 'HowTo');
  assert.equal(asArray(guideHowTo?.step).length, 4);
  assert.equal(asArray(firstWithType(guideHtml, 'FAQPage')?.mainEntity).length, 4);
  assert.equal(asRecord(firstWithType(guideHtml, 'SoftwareApplication')?.offers).price, 1);

  for (const page of ['docs.html', 'mcp.html', 'unduh.html']) {
    const howTo = firstWithType(readBuilt(page), 'HowTo');
    assert.ok(howTo, `${page} carries HowTo structured data`);
    assert.ok(asArray(howTo?.step).length >= 3, `${page} HowTo carries the visible steps`);
  }

  const bandingkanHtml = readBuilt('bandingkan.html');
  assert.equal(asArray(firstWithType(bandingkanHtml, 'FAQPage')?.mainEntity).length, 3);

  const articleHtml = readBuilt('artikel/ai-browser-indonesia.html');
  const article = firstWithType(articleHtml, 'BlogPosting');
  assert.equal(article?.datePublished, '2026-11-18');
  assert.equal(article?.dateModified, '2026-12-28');
  assert.equal(asRecord(article?.author).name, 'Navego');
  assert.equal(metaContent(articleHtml, 'property', 'og:type'), 'article');
  assert.equal(metaContent(articleHtml, 'property', 'article:published_time'), '2026-11-18');
  assert.equal(metaContent(articleHtml, 'property', 'article:modified_time'), '2026-12-28');

  const blogHtml = readBuilt('artikel.html');
  const blog = firstWithType(blogHtml, 'Blog');
  assert.equal(asArray(blog?.blogPost).length, 1);
});

test('the sitemap carries the same hreflang alternates as the localized landing pages', () => {
  const sitemap = fs.readFileSync(path.join(site, 'public/sitemap.xml'), 'utf8');
  assert.match(sitemap, /xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml"/);
  const localized = ['/', '/en', '/pt', '/de', '/fr', '/es', '/ar'];
  const tags = ['id-ID', 'en-US', 'ar', 'es-ES', 'fr-FR', 'de-DE', 'pt-BR'];
  for (const route of localized) {
    const block = sitemap.match(new RegExp(`<url>\\s*<loc>https://navego\\.pages\\.dev${route === '/' ? '/' : route}</loc>([\\s\\S]*?)</url>`))?.[1] ?? '';
    for (const language of tags) {
      assert.ok(block.includes(`hreflang="${language}"`), `${route} sitemap entry names ${language}`);
    }
    assert.ok(block.includes('hreflang="x-default"'), `${route} sitemap entry names x-default`);
    assert.equal((block.match(/<xhtml:link /g) ?? []).length, 8, `${route} sitemap entry carries seven locales plus x-default`);
  }
  const harga = sitemap.match(/<url><loc>https:\/\/navego\.pages\.dev\/harga<\/loc><\/url>/);
  assert.ok(harga, 'the non-localized pricing page keeps its plain sitemap entry');
});

test('llms.txt matches the shipped tool count, commands, prices, and proof', () => {
  const llms = fs.readFileSync(path.join(site, 'public/llms.txt'), 'utf8');
  const catalog = JSON.parse(fs.readFileSync(path.join(site, 'app/data/tools.json'), 'utf8')) as Array<{ items: unknown[] }>;
  const toolCount = catalog.reduce((sum, group) => sum + group.items.length, 0);
  assert.ok(llms.includes(`${toolCount} MCP tools`), `llms.txt names ${toolCount} MCP tools`);
  assert.ok(llms.includes('36 allowlisted browser primitives'), 'llms.txt names the allowlisted primitives');
  assert.ok(llms.includes('https://navego.pages.dev/changelog'), 'llms.txt links the release history instead of pinning a stale version');
  assert.ok(llms.includes('npx -y navego local'), 'llms.txt shows the local driver command');
  assert.ok(llms.includes('npx -y navego doctor'), 'llms.txt shows the doctor command');
  assert.ok(llms.includes('"args": ["-y", "navego", "local"]'), 'llms.txt MCP snippet includes the local argument');
  assert.doesNotMatch(llms, /"args": \["-y", "navego"\]/, 'llms.txt has no stale MCP snippet without local');
  assert.ok(llms.includes('578,104 bytes'), 'llms.txt carries the measured proof');
  assert.ok(llms.includes('no auto-renewal'), 'llms.txt states the billing rule');
  for (const url of ['https://navego.pages.dev/harga', 'https://navego.pages.dev/faq', 'https://navego.pages.dev/panduan-mcp-chrome-login', 'https://navego.pages.dev/mcp', 'https://navego.pages.dev/docs']) {
    assert.ok(llms.includes(url), `llms.txt links ${url}`);
  }
  assert.doesNotMatch(llms, /40 `browser_/, 'llms.txt does not repeat the old 40-tool count');
});

test('robots.txt allows crawlers and points at the sitemap and the AI index', () => {
  const robots = fs.readFileSync(path.join(site, 'public/robots.txt'), 'utf8');
  assert.match(robots, /User-agent: \*/);
  assert.match(robots, /Allow: \//);
  for (const pathName of ['/dashboard', '/akun', '/invoice', '/api/']) {
    assert.match(robots, new RegExp(`Disallow: ${pathName}`), `${pathName} stays out of the index`);
  }
  assert.match(robots, /https:\/\/navego\.pages\.dev\/llms\.txt/);
  assert.match(robots, /Sitemap: https:\/\/navego\.pages\.dev\/sitemap\.xml/);
});

test('the meta helper carries article times and explicit noindex', () => {
  const article = seoMeta({
    title: 'T',
    description: 'D',
    path: '/artikel/ai-browser-indonesia',
    type: 'article',
    publishedTime: '2026-11-18',
    modifiedTime: '2026-12-28'
  });
  const find = (key: string, value: string) => article.find((tag) => tag[key] === value)?.content;
  assert.equal(find('property', 'og:type'), 'article');
  assert.equal(find('property', 'article:published_time'), '2026-11-18');
  assert.equal(find('property', 'article:modified_time'), '2026-12-28');
  assert.equal(find('name', 'robots'), INDEX_ROBOTS);
  const hidden = seoMeta({ title: 'T', description: 'D', path: '/404', noindex: true });
  assert.equal(hidden.find((tag) => tag.name === 'robots')?.content, NOINDEX_ROBOTS);
});
