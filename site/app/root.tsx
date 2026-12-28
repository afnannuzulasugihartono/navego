import { useEffect } from 'react';
import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation, useRouteError } from 'react-router';
import type { ReactNode } from 'react';
import { trackDwell, trackScroll, trackView } from './lib/funnel';
import { localeFromPath, COPY } from './lib/languages';
import { jsonLd } from './lib/json-ld';
import { siteGraph } from './lib/structured-data';
import './tokens.css';
import './brand.css';

export function Layout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const locale = localeFromPath(location.pathname);
  return (
    <html lang={locale} dir={COPY[locale].dir}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#f6f1e7" />
        <link rel="icon" type="image/svg+xml" href="/icon.svg" />
        <Meta />
        <Links />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(siteGraph()) }} />
      </head>
      <body>
        <a className="skip-link" href="#main">Langsung ke isi</a>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function Root() {
  const location = useLocation();
  const locale = localeFromPath(location.pathname);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = COPY[locale].dir;
  }, [locale]);

  useEffect(() => {
    trackView(location.pathname);
  }, [location.pathname]);

  useEffect(() => {
    const seen = new Set<number>();
    const onScroll = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      if (scrollable <= 0) return;
      const percent = Math.round((window.scrollY / scrollable) * 100);
      for (const depth of [25, 50, 75, 100]) {
        if (percent >= depth && !seen.has(depth)) {
          seen.add(depth);
          trackScroll(depth, location.pathname);
        }
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    const timers = [10, 30, 60, 120].map((seconds) => window.setTimeout(() => trackDwell(seconds, location.pathname), seconds * 1000));
    return () => {
      window.removeEventListener('scroll', onScroll);
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [location.pathname]);

  return <Outlet />;
}

export function ErrorBoundary() {
  const error = useRouteError();
  const is404 = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className="wrap error-page">
      <p className="section-head"><h2>{is404 ? 'Halaman ini tidak ada.' : 'Terjadi kesalahan.'}</h2></p>
      <p className="text-muted">
        {is404 ? 'Tautan yang Anda ikuti mungkin sudah dipindahkan.' : 'Coba muat ulang halaman ini.'}{' '}
        <a href="/">Kembali ke beranda</a>
      </p>
    </main>
  );
}
