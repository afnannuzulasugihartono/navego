// decisions.json -> site-canonical-01 (a rel="canonical" signal must be a link element), site-hreflang-01, site-structured-data-01

import { SITE_ENVIRONMENT, SITE_ORIGIN, type SiteEnvironment } from './environment.ts';

const SITE = SITE_ORIGIN;
const OG_IMAGE = `${SITE}/og-cover.png`;
const TWITTER = '@navego';

export const INDEX_ROBOTS = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
export const NOINDEX_ROBOTS = 'noindex, nofollow';

export function robotsFor(environment: SiteEnvironment, noindex = false): string {
  return noindex || environment === 'development' ? NOINDEX_ROBOTS : INDEX_ROBOTS;
}

const LOCALE_TAGS: Record<string, string> = {
  id: 'id-ID',
  en: 'en-US',
  ar: 'ar',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  pt: 'pt-BR'
};

const LOCALE_PATHS: Record<string, string> = {
  id: '/',
  en: '/en',
  ar: '/ar',
  es: '/es',
  fr: '/fr',
  de: '/de',
  pt: '/pt'
};

type SeoType = 'website' | 'article';

interface SeoInput {
  title: string;
  description: string;
  path: string;
  locale?: string;
  alternates?: boolean;
  type?: SeoType;
  publishedTime?: string;
  modifiedTime?: string;
  noindex?: boolean;
}

export function seoMeta({
  title,
  description,
  path,
  locale = 'id_ID',
  alternates = false,
  type = 'website',
  publishedTime,
  modifiedTime,
  noindex = false
}: SeoInput) {
  const url = `${SITE}${path}`;
  const tags: Array<Record<string, string>> = [
    { title },
    { name: 'description', content: description },
    { name: 'robots', content: robotsFor(SITE_ENVIRONMENT, noindex) },
    { name: 'author', content: 'Navego' },
    { property: 'og:site_name', content: 'Navego' },
    { property: 'og:locale', content: locale },
    { property: 'og:type', content: type },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:url', content: url },
    { property: 'og:image', content: OG_IMAGE },
    { property: 'og:image:type', content: 'image/png' },
    { property: 'og:image:width', content: '1200' },
    { property: 'og:image:height', content: '630' },
    { property: 'og:image:alt', content: 'Navego — Asisten AI di browser Anda' },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
    { name: 'twitter:image', content: OG_IMAGE },
    { name: 'twitter:image:alt', content: 'Navego — Asisten AI di browser Anda' },
    { name: 'twitter:site', content: TWITTER },
    { tagName: 'link', rel: 'canonical', href: url },
  ];
  if (type === 'article' && publishedTime) tags.push({ property: 'article:published_time', content: publishedTime });
  if (type === 'article' && modifiedTime) tags.push({ property: 'article:modified_time', content: modifiedTime });
  if (alternates) {
    for (const [code, tag] of Object.entries(LOCALE_TAGS)) {
      tags.push({ tagName: 'link', rel: 'alternate', hrefLang: tag, href: `${SITE}${LOCALE_PATHS[code]}` });
    }
    tags.push({ tagName: 'link', rel: 'alternate', hrefLang: 'x-default', href: `${SITE}/` });
  }
  return tags;
}
