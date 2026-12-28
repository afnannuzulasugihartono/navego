// decisions.json -> D32, D34, D35, D36, D38, site-design-01, local-doctor-verdict-01 (one mark, no eyebrows, h1 first; the proof and the doctor state are honest)



import { useEffect } from 'react';
import { Link } from 'react-router';
import { seoMeta } from '../lib/seo.js';
import { TOOL_COUNT } from '../lib/tool-count.js';
import { COPY } from '../data/copy';
import { SiteFooter, SiteHeader, VERSION } from '../components/Chrome';
import { CopyCommand } from '../components/CopyCommand';
import { recordInstallCopy, trackUiClick } from '../lib/funnel';
import { WINDOWS_INSTALL_COMMAND } from '../lib/install-command';
import { announceSession, getReturnTo, proveSession, storeEmail, storeRefreshToken, storeToken } from '../lib/auth';
import popupProof from '../../../docs/store/screenshots/popup-pair-1280x800.png';
import portalProof from '../../../docs/proof/extension-portal.jpg';
import '../components/proof-shot.css';
import '../components/hero.css';
import { jsonLd } from '../lib/json-ld.js';
import { SITE_ORIGIN } from '../lib/environment.ts';



const REPO_URL = 'https://github.com/afnannuzulasugihartono/navego';
const POPUP_SHOT = `${REPO_URL}/blob/main/docs/store/screenshots/popup-pair-1280x800.png`;
const PORTAL_SHOT = `${REPO_URL}/blob/main/docs/proof/extension-portal.jpg`;
const FIVE_RUN_NOTE = `${REPO_URL}/blob/main/docs/proof/2026-11-27-engineer.md`;
const STARTING_PRICE_USD = 1;

export function meta() {
  return seoMeta({
    title: 'Navego - agent AI di Chrome yang sudah Anda masuki',
    description: 'Server MCP lokal yang memakai sesi Chrome Anda sendiri: satu perintah, lalu tugas selesai sebagai berkas di komputer Anda. Bukti lima kali jalan tersedia di halaman ini.',
    path: '/',
    alternates: true
  });
}

type Phase = 'form' | 'signedIn';

export default function Index() {


  const phase: Phase = 'form';
  const returnTo = () => getReturnTo();

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const accessToken = fragment.get('access_token');
    if (!accessToken) return;
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    const refreshToken = fragment.get('refresh_token');
    void (async () => {
      const proof = await proveSession(accessToken).catch(() => ({}));
      if (!proof || !('email' in proof)) return;
      storeToken(accessToken);
      if (refreshToken) storeRefreshToken(refreshToken);
      storeEmail(proof.email as string);
      announceSession(proof.email as string);
      window.location.replace(returnTo());
    })();
  }, []);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          "@id": `${SITE_ORIGIN}/#software`,
          "name": "Navego",
          "url": `${SITE_ORIGIN}/`,
          "applicationCategory": "DeveloperApplication",
          "operatingSystem": "Windows 10/11, macOS, Linux",
          "description": "Local MCP server that drives the person's own signed-in Chrome and saves checked files.",
          "license": `${REPO_URL}/blob/main/LICENSE`,
          "sameAs": [REPO_URL, "https://www.npmjs.com/package/navego"],
          "softwareVersion": VERSION,
          "featureList": ["Local MCP server over stdio", "Uses the signed-in Chrome session", "Saves results as files on the machine"],
          "offers": {
            "@type": "Offer",
            "price": STARTING_PRICE_USD,
            "priceCurrency": "USD",
            "url": `${SITE_ORIGIN}/harga`,
            "availability": "https://schema.org/InStock"
          }
        }) }} />
      <SiteHeader current="/" />
      <main id="main">
        <section className="page-hero landing-hero" aria-labelledby="value-title">
          <div className="wrap landing-grid">
            <div className="landing-copy">
              <p className="eyebrow">{COPY.eyebrow}</p>
              <h1 id="value-title">Dari prompt jadi berkas.</h1>
              <p className="lede">{COPY.productLine}</p>
              <p className="outcome">{COPY.outcome}</p>
              <ul className="guardrails">
                {COPY.guardrails.map((item) => <li key={item}>{item}</li>)}
              </ul>
              <p className="price-line"><strong>{COPY.priceLine(STARTING_PRICE_USD)}</strong> Rincian di <Link to="/harga" onClick={() => trackUiClick('pricing', '/')}>harga</Link>.</p>
              <div className="hero-cta">
                <Link className="btn btn-solid" to="/harga" onClick={() => trackUiClick('hero-primary', '/')}>Lihat harga</Link>
                <Link className="btn btn-ghost" to="/unduh" onClick={() => trackUiClick('hero-secondary', '/')}>Semua cara memasang</Link>
              </div>
              <p className="note">macOS dan Linux: <Link to="/unduh">unduh .zip</Link>. Sudah punya akun? <Link to="/dashboard">Buka dashboard</Link>.</p>
              <div className="proof-chips">
                <a className="chip" href={REPO_URL} rel="noreferrer">Kode MIT</a>
                <a className="chip" href="https://www.npmjs.com/package/navego" rel="noreferrer">npm navego {VERSION}</a>
                <a className="chip" href={POPUP_SHOT} rel="noreferrer">Tangkapan layar asli</a>
              </div>
              <ol className="hero-steps">
                {COPY.steps.map((step) => <li key={step}>{step}</li>)}
              </ol>
            </div>

            <div className="landing-art">
              <figure className="proof-sheet">
                <img
                  src="/proof/navego-drive-pdf-page1.jpg"
                  width={780}
                  height={1103}
                  alt="Halaman pertama surat keputusan rektor yang diunduh Navego: dokumen asli, nama, NIM, dan tanda tangan diburam."
                />
                <figcaption>Hasil asli, nama, NIM, dan tanda tangan diburam.</figcaption>
              </figure>

              <div className="card install-card">
                {phase === 'form' ? (
                  <CopyCommand
                    id="landing-install"
                    label="Windows"
                    command={WINDOWS_INSTALL_COMMAND}
                    buttonLabel="Salin perintah"
                    successMessage="Perintah disalin. Jalankan di PowerShell."
                    onCopied={() => recordInstallCopy('landing')}
                  />
                ) : null}
              </div>
            </div>
          </div>
        </section>

        <section className="section" aria-labelledby="bukti-title">
          <div className="wrap">
            <div className="section-head">
              <div><h2 id="bukti-title" className="section-title">Bukti yang bisa Anda periksa.</h2></div>
              <p className="section-note">Tangkapan layar asli, berkas asli, angka yang kami ukur sendiri.</p>
            </div>
            <div className="stat-strip">
              <div className="stat"><b>5</b><span>uji, satu tugas</span></div>
              <div className="stat"><b>2</b><span>PDF terverifikasi</span></div>
              <div className="stat"><b>{TOOL_COUNT}</b><span>tool MCP, MIT</span></div>
            </div>
            <div className="tile-grid mt-6">
              <article className="tile">
                <h3>Berkas yang bisa Anda buka</h3>
                <p>578.104 byte, dua halaman. Nama, NIM, dan tanda tangan diburam atas permintaan pemilik.</p>
                <p>
                  <a href="/contoh/laporan-keuangan-2026-09.xlsx" download>Laporan (.xlsx)</a> ·
                  <a href="/contoh/rencana-pemasaran-2027.docx" download> Rencana (.docx)</a> ·
                  <a href="/contoh/rencana-strategis-2027.pptx" download> Deck (.pptx)</a>
                </p>
              </article>
              <article className="tile">
                <h3>Halaman tempat berkas diambil</h3>
                <img className="proof-shot" src={portalProof} alt="Portal contoh dengan tombol Unduh CSV yang ditandai" width={1280} height={800} loading="lazy" decoding="async" />
                <p><a href={PORTAL_SHOT} rel="noreferrer">Tangkapan layar asli</a></p>
              </article>
            </div>
            <p className="note mt-6">Batas jujur: belum Firefox atau Safari, belum di Chrome Web Store. Password, OTP, dan CVV selalu ditolak. <a href={FIVE_RUN_NOTE} rel="noreferrer">Baca catatan lima kali jalan, termasuk yang gagal →</a> · <Link to="/panduan-mcp-chrome-login">Panduan MCP di Chrome yang sudah masuk →</Link></p>
            <details className="note-details mt-4">
              <summary>Tangkapan layar popup extension</summary>
              <img className="proof-shot" src={popupProof} alt="Popup ekstensi Navego dengan tombol Pair this browser" width={1280} height={800} decoding="async" />
            </details>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
