// @last-edited: 2026-11-29 UTC+7.
// @title: one public page per widely used language, sharing the same honest promise.
// @dependencies: useLocation, Link, seoMeta, site header and footer, languages copy.

import { Link, useLocation } from 'react-router';
import { seoMeta } from '../lib/seo.js';
import { SiteFooter, SiteHeader } from '../components/Chrome';
import { COPY, localeFromPath, LOCALES } from '../lib/languages.js';

export function meta() {
  return seoMeta({
    title: 'Navego — local browser agent',
    description: 'A local MCP server that drives the Chrome you are already signed into. No session export, no cloud credentials, real files on your machine.',
    path: '/en'
  });
}

export default function LocalePage() {
  const { pathname } = useLocation();
  const locale = localeFromPath(pathname);
  const copy = COPY[locale];
  return (
    <>
      <SiteHeader current={`/${locale}`} />
      <main lang={locale} dir={copy.dir}>
        <section className="page-hero">
          <div className="wrap">
            <h1>{copy.title}</h1>
            <p className="lede">{copy.lede}</p>
            <p className="note">{copy.slogan} {copy.proof}</p>
            <div className="hero-cta">
              <Link className="btn btn-solid" to="/en/unduh">{copy.install}</Link>
              <Link className="btn btn-ghost" to="/en/harga">{copy.explore}</Link>
            </div>
            <nav aria-label="Languages" className="hero-cta mt-2">
              {LOCALES.map((code) => (
                <Link key={code} className="btn btn-ghost btn-sm" to={`/${code}`} aria-current={code === locale ? 'page' : undefined}>
                  {COPY[code].label}
                </Link>
              ))}
            </nav>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
