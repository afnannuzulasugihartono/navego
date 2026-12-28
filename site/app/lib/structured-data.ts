// decisions.json -> site-structured-data-01

import { SITE_ORIGIN } from './environment.ts';

export const SITE_URL = `${SITE_ORIGIN}/`;
export const REPOSITORY_URL = 'https://github.com/afnannuzulasugihartono/navego';
export const PACKAGE_URL = 'https://www.npmjs.com/package/navego';
export const LICENSE_URL = `${REPOSITORY_URL}/blob/main/LICENSE`;
export const OG_IMAGE_URL = `${SITE_ORIGIN}/og-cover.png`;
export const SOFTWARE_APPLICATION_ID = `${SITE_ORIGIN}/#software`;

const ORGANIZATION_ID = `${SITE_ORIGIN}/#organization`;
const WEBSITE_ID = `${SITE_ORIGIN}/#website`;

export interface QaItem {
  readonly q: string;
  readonly a: string;
}

export function siteGraph(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': ORGANIZATION_ID,
        name: 'Navego',
        url: SITE_URL,
        logo: { '@type': 'ImageObject', url: `${SITE_ORIGIN}/navego-mark.svg` },
        description: 'Navego is a local MCP server and browser extension that uses the signed-in browser to turn a command into a file on the person\'s machine.',
        sameAs: [REPOSITORY_URL, PACKAGE_URL]
      },
      {
        '@type': 'WebSite',
        '@id': WEBSITE_ID,
        name: 'Navego',
        url: SITE_URL,
        inLanguage: ['id-ID', 'en-US', 'ar', 'es-ES', 'fr-FR', 'de-DE', 'pt-BR'],
        publisher: { '@id': ORGANIZATION_ID }
      }
    ]
  };
}

export function softwareApplication(input: {
  price: number;
  version?: string;
  description?: string;
  offerPath?: string;
  featureList?: readonly string[];
}): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    '@id': SOFTWARE_APPLICATION_ID,
    name: 'Navego',
    url: SITE_URL,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Windows 10/11, macOS, Linux',
    description: input.description ?? 'Local MCP server that drives the person\'s own signed-in Chrome and saves checked files.',
    license: LICENSE_URL,
    sameAs: [REPOSITORY_URL, PACKAGE_URL],
    ...(input.version ? { softwareVersion: input.version } : {}),
    featureList: [...(input.featureList ?? [
      'Local MCP server over stdio',
      'Uses the signed-in Chrome session',
      'Saves results as files on the machine'
    ])],
    offers: {
      '@type': 'Offer',
      price: input.price,
      priceCurrency: 'USD',
      url: `${SITE_ORIGIN}${input.offerPath ?? '/harga'}`,
      availability: 'https://schema.org/InStock'
    }
  };
}

export function faqPage(items: readonly QaItem[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a }
    }))
  };
}

export function howToPage(input: { name: string; description: string; steps: readonly string[] }): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: input.name,
    description: input.description,
    step: input.steps.map((text, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      text
    }))
  };
}

export function productPage(input: { description: string; lowPrice: number; highPrice: number; path?: string }): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: 'Navego',
    description: input.description,
    brand: { '@type': 'Brand', name: 'Navego' },
    url: `${SITE_ORIGIN}${input.path ?? '/harga'}`,
    offers: {
      '@type': 'AggregateOffer',
      lowPrice: input.lowPrice,
      highPrice: input.highPrice,
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock'
    }
  };
}

export function blogPosting(input: {
  headline: string;
  description: string;
  path: string;
  datePublished: string;
  dateModified: string;
  locale?: string;
}): Record<string, unknown> {
  const url = `${SITE_ORIGIN}${input.path}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: input.headline,
    description: input.description,
    url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    datePublished: input.datePublished,
    dateModified: input.dateModified,
    inLanguage: input.locale ?? 'id-ID',
    author: { '@type': 'Organization', name: 'Navego', url: SITE_URL },
    publisher: {
      '@type': 'Organization',
      '@id': ORGANIZATION_ID,
      name: 'Navego',
      logo: { '@type': 'ImageObject', url: `${SITE_ORIGIN}/navego-mark.svg` }
    },
    image: OG_IMAGE_URL,
    isPartOf: { '@id': WEBSITE_ID }
  };
}

export function blogPage(input: {
  name: string;
  description: string;
  posts: ReadonlyArray<{ headline: string; path: string; datePublished: string; description: string }>;
}): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: input.name,
    description: input.description,
    url: `${SITE_ORIGIN}/artikel`,
    inLanguage: 'id-ID',
    publisher: { '@id': ORGANIZATION_ID },
    blogPost: input.posts.map((post) => ({
      '@type': 'BlogPosting',
      headline: post.headline,
      description: post.description,
      url: `${SITE_ORIGIN}${post.path}`,
      datePublished: post.datePublished
    }))
  };
}
