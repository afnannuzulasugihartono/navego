import { Link, useLocation } from 'react-router';
import { seoMeta } from '../lib/seo.js';
import { SiteFooter, SiteHeader } from '../components/Chrome';
import { COPY, localeFromPath, LOCALES } from '../lib/languages.js';

const LOCALE_SEO: Record<string, { title: string; description: string }> = {
  en: {
    title: 'Navego — local browser agent',
    description: 'A local MCP server that drives the Chrome you are already signed into. No session export, no cloud credentials, real files on your machine.'
  },
  ar: {
    title: 'Navego — وكيل محلي داخل المتصفح',
    description: 'خادم MCP محلي يقود Chrome الذي سجّلت الدخول إليه بالفعل. لا تُصدَّر الجلسة ولا تُرسل بيانات الدخول إلى السحابة، والنتيجة ملف على جهازك.'
  },
  es: {
    title: 'Navego — agente local en tu navegador',
    description: 'Un servidor MCP local que conduce el Chrome donde ya iniciaste sesión. Sin exportar la sesión, sin credenciales en la nube, con archivos reales en tu equipo.'
  },
  fr: {
    title: 'Navego — agent local dans votre navigateur',
    description: 'Un serveur MCP local qui pilote le Chrome où vous êtes déjà connecté. Aucune session exportée, aucun identifiant dans le cloud, de vrais fichiers sur votre machine.'
  },
  de: {
    title: 'Navego — lokaler Agent in deinem Browser',
    description: 'Ein lokaler MCP-Server, der den Chrome steuert, in dem du bereits angemeldet bist. Keine Sitzung exportiert, keine Zugangsdaten in der Cloud, echte Dateien auf deinem Rechner.'
  },
  pt: {
    title: 'Navego — agente local no seu navegador',
    description: 'Um servidor MCP local que conduz o Chrome onde você já está conectado. Nenhuma sessão exportada, nenhuma credencial na nuvem, arquivos reais no seu computador.'
  }
};

export function meta({ location }: { location: { pathname: string } }) {
  const locale = localeFromPath(location.pathname);
  const seo = LOCALE_SEO[locale] ?? LOCALE_SEO.en!;
  return seoMeta({
    title: seo.title,
    description: seo.description,
    path: locale === 'id' ? '/' : `/${locale}`,
    locale: locale === 'id' ? 'id_ID' : locale,
    alternates: true
  });
}

export default function LocalePage() {
  const { pathname } = useLocation();
  const locale = localeFromPath(pathname);
  const copy = COPY[locale];
  return (
    <>
      <SiteHeader current={`/${locale}`} />
      <main id="main" lang={locale} dir={copy.dir}>
        <section className="page-hero">
          <div className="wrap">
            <h1>{copy.title}</h1>
            <p className="lede">{copy.lede}</p>
            <p className="note">{copy.slogan} {copy.proof}</p>
            <div className="hero-cta">
              <Link className="btn btn-solid" to={locale === 'id' ? '/unduh' : '/en/unduh'}>{copy.install}</Link>
              <Link className="btn btn-ghost" to={locale === 'id' ? '/harga' : '/en/harga'}>{copy.explore}</Link>
            </div>
            <h2 className="locale-languages">{locale === 'id' ? 'Bahasa' : 'Language'}</h2>
            <nav aria-label="Languages" className="hero-cta mt-2">
              {LOCALES.map((code) => (
                <Link key={code} className="btn btn-ghost btn-sm" to={`/${code}`} aria-current={code === locale ? 'page' : undefined} hrefLang={code}>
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
