// decisions.json -> site-canonical-01 (a rel="canonical" signal must be a link element), site-hreflang-01

import { SITE_ENVIRONMENT, SITE_ORIGIN } from './environment.ts';

const SITE = SITE_ORIGIN;
const OG_IMAGE = `${SITE}/og-cover.png`;
const TWITTER = '@navego';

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

interface SeoInput {
  title: string;
  description: string;
  path: string;
  locale?: string;
  alternates?: boolean;
}

export function seoMeta({ title, description, path, locale = 'id_ID', alternates = false }: SeoInput) {
  const url = `${SITE}${path}`;
  const tags: Array<Record<string, string>> = [
    { title },
    { name: 'description', content: description },
    { property: 'og:site_name', content: 'Navego' },
    { property: 'og:locale', content: locale },
    { property: 'og:type', content: 'website' },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:url', content: url },
    { property: 'og:image', content: OG_IMAGE },
    { property: 'og:image:width', content: '1200' },
    { property: 'og:image:height', content: '630' },
    { property: 'og:image:alt', content: 'Navego — Asisten AI di browser Anda' },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
    { name: 'twitter:image', content: OG_IMAGE },
    { name: 'twitter:site', content: TWITTER },
    { tagName: 'link', rel: 'canonical', href: url },
  ];
  if (alternates) {
    for (const [code, tag] of Object.entries(LOCALE_TAGS)) {
      tags.push({ tagName: 'link', rel: 'alternate', hrefLang: tag, href: `${SITE}${LOCALE_PATHS[code]}` });
    }
    tags.push({ tagName: 'link', rel: 'alternate', hrefLang: 'x-default', href: `${SITE}/` });
  }
  if (SITE_ENVIRONMENT === 'development') tags.push({ name: 'robots', content: 'noindex, nofollow' });
  return tags;
}
