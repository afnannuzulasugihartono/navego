// decisions.json -> D35, D36, D37 (no eyebrows, h1 first, commas not middle dots)
// decisions.json -> site-structured-data-01



import { useState } from 'react';
import { seoMeta } from '../lib/seo.js';
import { TOOL_COUNT } from '../lib/tool-count.js';
import { COPY } from '../data/copy';
import { Link } from 'react-router';
import { SiteFooter, SiteHeader, VERSION } from '../components/Chrome';
import { jsonLd } from '../lib/json-ld.js';
import { softwareApplication } from '../lib/structured-data.js';

export function meta() {
  return seoMeta({
    title: 'Fitur — Navego',
    description: `${TOOL_COUNT} tool MCP di atas 36 primitive browser, enam izin, empat berkas contoh.`,
    path: '/fitur'
  });
}

const ROLES = [
  ['Operator', 'Buka portal, cari data, unduh CSV', 'browser_open_url, browser_find_element (mode text), browser_download_file'],
  ['Analis', 'Rangkai laporan, buku kerja, deck, atau dokumen Word — cek asal tiap angka', 'artifact_build (target: word | xlsx | pptx | docx)'],
  ['Pengembang', 'Pasang driver lokal, panggil dari harness', 'browser_status, browser_run_steps, browser_wait_until']
] as const;

const LANGKAH = [
  ['Tulis', 'Satu kalimat. Selesai.'],
  ['Baca', 'Halaman dan tombol dibaca dari tab terbuka.'],
  ['Isi', 'Diisi sesuai instruksi Anda.'],
  ['Simpan', 'Berkasnya tersimpan. Jejaknya di dashboard.']
] as const;

const KEMAMPUAN = [
  ['baca', 'Baca halaman', 'Teks dan tabel tab yang Anda sebut — bukan semua tab.'],
  ['isi', 'Isi formulir', 'Ditemukan dari label.'],
  ['klik', 'Klik dan gulir', 'Tombol, menu, dan daftar yang bergulir.'],
  ['tunggu', 'Tunggu perubahan', 'Halaman lambat ditunggu, bukan ditebak.'],
  ['simpan', 'Simpan berkas', 'Excel, Word, dan CSV di folder Anda.'],
  ['verifikasi', 'Verifikasi hasil', 'Setiap berkas membawa SHA-256.']
] as const;

const KENDALI = [
  ['Tab latar, sesi asli', 'Tab baru di background, dengan profil dan cookie Anda. Tidak perlu login ulang.'],
  ['Jeda & ambil alih', 'OTP, captcha, dan login berhenti sebagai needsHuman, bukan retry sampai token habis.'],
  ['Hasil parsial yang jujur', 'Langkah yang berhasil disimpan; kegagalannya dicatat, bukan diulang.'],
  ['Konten bukan perintah', 'Teks halaman adalah data, bukan perintah. Tidak ada eval.']
] as const;

const PERMISSIONS = [
  ['tabs', 'Buka dan navigasi tab yang Anda tunjuk.'],
  ['scripting', 'Skrip tetap hidup selama bekerja.'],
  ['storage', 'Menyimpan token Anda.'],
  ['alarms', 'Menjadwalkan pemeriksaan di latar.'],
  ['debugger', 'Klik tepercaya dan tangkapan layar.'],
  ['downloads', 'Menyimpan berkas hasil kerja.']
] as const;

const PATHS: Record<string, string> = {
  baca: 'M4 5h16v14H4z M8 9h8 M8 13h5',
  isi: 'M4 7h16 M4 12h16 M4 17h10',
  klik: 'M6 3l12 8-5 1 3 6-2 1-3-6-3 4z',
  tunggu: 'M12 7v5l3 2 M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z',
  simpan: 'M12 4v10 M8 10l4 4 4-4 M4 18h16',
  verifikasi: 'M4 12l5 5L20 6'
};

function Ikon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name] ?? PATHS.baca} />
    </svg>
  );
}

function RoleTabs() {
  const [active, setActive] = useState(0);
  const [role, task, tools] = ROLES[active] ?? ROLES[0];
  return (
    <div className="role-tabs" data-ui>
      <div className="role-list" role="tablist" aria-label="Jalur pengguna">
        {ROLES.map(([name], index) => (
          <button key={name} type="button" role="tab" aria-selected={index === active} className={index === active ? 'role-tab is-active' : 'role-tab'} onClick={() => setActive(index)}>{name}</button>
        ))}
      </div>
      <div className="role-detail" role="tabpanel">
        <h3>{task}</h3>
        <code>{tools}</code>
        <p>Contoh berkas nyata: <a href="/contoh/laporan-keuangan-2026-09.xlsx" download>Laporan (.xlsx)</a>, <a href="/contoh/rencana-strategis-2027.pptx" download>Rencana (.pptx)</a>.</p>
      </div>
    </div>
  );
}

const APP_SCHEMA = softwareApplication({
  price: 1,
  version: VERSION,
  description: 'Server MCP lokal yang memakai sesi Chrome Anda sendiri dan menyimpan hasil kerja sebagai berkas di komputer Anda.',
  featureList: [...KEMAMPUAN.map(([, title]) => title), ...KENDALI.map(([title]) => title)]
});

export default function Fitur() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(APP_SCHEMA) }} />
      <SiteHeader current="/fitur" />
      <main id="main">
        <section className="page-hero">
          <div className="wrap">
            <h1>Yang bisa dikerjakan Navego.</h1>
            <p className="lede">{COPY.productLine}</p>
            <div className="hero-cta">
              <Link className="btn btn-solid" to="/unduh">Unduh navego</Link>
              <Link className="btn btn-ghost" to="/docs">Baca docs</Link>
            </div>
          </div>
        </section>

        <section className="band band-soft" aria-labelledby="taskTitle">
          <div className="wrap">
            <div className="section-head">
              <div>
                <h2 id="taskTitle" className="section-title">Empat langkah.</h2>
              </div>
            </div>
            <div className="value-grid">
              {LANGKAH.map(([title, body], index) => (
                <div className="value-card" key={title}>
                  <span className="start-num">{index + 1}</span>
                  <b>{title}</b>
                  <p>{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="band" aria-labelledby="kemampuanTitle">
          <div className="wrap">
            <div className="section-head">
              <div>
                <h2 id="kemampuanTitle" className="section-title">Enam hal, satu mesin.</h2>
              </div>
              <p className="section-note">{TOOL_COUNT} tool MCP di atas 36 primitive browser.</p>
            </div>
            <div className="card-row">
              {KEMAMPUAN.map(([icon, title, body]) => (
                <article className="tile-xl" key={title}>
                  <div className="tile-media"><Ikon name={icon} /></div>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="band band-soft" aria-labelledby="roleTitle">
          <div className="wrap">
            <div className="section-head">
              <div>
                <h2 id="roleTitle" className="section-title">Satu produk, tiga pintu.</h2>
              </div>
            </div>
            <RoleTabs />
          </div>
        </section>

        <section className="band" aria-labelledby="kendaliTitle">
          <div className="wrap">
            <div className="section-head">
              <div>
                <h2 id="kendaliTitle" className="section-title">Saat pekerjaan tidak mulus.</h2>
              </div>
              <p className="section-note">Kegagalan berhenti dengan alasan, bukan retry.</p>
            </div>
            <div className="value-grid">
              {KENDALI.map(([title, body]) => (
                <div className="value-card" key={title}>
                  <b>{title}</b>
                  <p>{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="band band-dark" aria-labelledby="permTitle">
          <div className="wrap">
            <div className="section-head">
              <div>
                <h2 id="permTitle" className="section-title">Enam izin, tidak lebih.</h2>
              </div>
              <p className="section-note">Tidak ada izin lain di luar daftar ini.</p>
            </div>
            <div className="value-grid">
              {PERMISSIONS.map(([name, why]) => (
                <div className="value-card value-card--dark" key={name}>
                  <code>{name}</code>
                  <p>{why}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="band">
          <div className="wrap">
            <div className="cta-band">
              <h2 className="section-title text-on-dark">Mulai dari satu perintah.</h2>
              <p>Pair device, jalankan satu pekerjaan, buka berkasnya.</p>
              <div className="hero-cta mt-2">
                <Link className="btn btn-solid" to="/unduh">Unduh navego</Link>
                <Link className="btn btn-ghost" to="/harga">Lihat harga</Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
