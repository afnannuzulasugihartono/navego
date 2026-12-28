// decisions.json -> D35, D36, site-seo-01 (no eyebrows, h1 first; answer first for answer engines)
// decisions.json -> site-structured-data-01, site-answer-first-01



import { Link } from 'react-router';
import { seoMeta } from '../lib/seo.js';
import { COPY } from '../data/copy';
import { SiteFooter, SiteHeader } from '../components/Chrome';
import { jsonLd } from '../lib/json-ld.js';
import { blogPosting } from '../lib/structured-data.js';

const PUBLISHED = '2026-11-18';
const MODIFIED = '2026-12-28';

export function meta() {
  return seoMeta({
    title: 'AI yang mengenal browser Anda, dalam bahasa Indonesia — Navego',
    description: 'Kenapa asisten AI harus dijalankan di browser Anda sendiri — bukan di server orang lain — dan bagaimana Navego bekerja tanpa browser otomatis di cloud.',
    path: '/artikel/ai-browser-indonesia',
    type: 'article',
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED
  });
}

const TOC = [
  ['#sandbox', 'Browser Anda bukan sandbox'],
  ['#luar', 'Bukan otomasi dari luar'],
  ['#beda', 'Dua hal yang berbeda'],
  ['#bahasa', 'Bahasa Indonesia, bukan terjemahan'],
  ['#batas', 'Yang belum bisa, jujur']
] as const;

const FAQ = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'Di mana asisten AI harus dijalankan supaya bisa memakai sesi login saya?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: COPY.productLine
      }
    },
    {
      '@type': 'Question',
      name: 'Apakah Navego memakai browser otomatis di cloud?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Tidak. Navego memakai browser yang sudah ada dengan sesi yang sudah ada. Halaman dibaca apa adanya dan kolom ditemukan dari label, bukan skrip yang ditulis untuk satu tata letak situs.'
      }
    },
    {
      '@type': 'Question',
      name: 'Apa batasan Navego saat ini?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Belum berjalan di Firefox dan Safari, dan ekstensinya belum tersedia di Chrome Web Store. Pemasangan dilakukan dari navego.pages.dev. Batasan ini disebutkan apa adanya.'
      }
    }
  ]
};

const ARTICLE = blogPosting({
  headline: 'AI yang mengenal browser Anda, dalam bahasa Indonesia',
  description: 'Kenapa asisten AI harus dijalankan di browser Anda sendiri — bukan di server orang lain — dan bagaimana Navego bekerja tanpa browser otomatis di cloud.',
  path: '/artikel/ai-browser-indonesia',
  datePublished: PUBLISHED,
  dateModified: MODIFIED
});

export default function AiBrowserIndonesia() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(FAQ) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ARTICLE) }} />
      <SiteHeader current="/artikel" />
      <main id="main">
        <article>
          <header className="article-hero">
          <div className="wrap">
            <h1>AI yang mengenal browser Anda, dalam bahasa Indonesia.</h1>
            <p className="lede lede--article">Asisten AI yang mengambil alih browser bukan hal baru. Yang jarang dibicarakan: di mana asisten itu seharusnya berjalan.</p>
            <p><strong>Jawaban singkat:</strong> jalankan asisten di browser yang sudah Anda masuki, karena di situlah sesi, portal, dan berkas kerja Anda sudah ada; Navego bekerja di sana sebagai server MCP lokal, tanpa browser cloud.</p>
            <p>{COPY.productLine}</p>
            <p className="article-meta"><span>18 November 2026</span><span>Diperbarui 28 Desember 2026</span><span>8 menit baca</span><span>Navego</span></p>
          </div>
        </header>

        <div className="wrap article-layout">
          <nav className="article-toc" aria-label="Di artikel ini">
            {TOC.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
          </nav>

          <div className="article-body">
            <h2 id="sandbox">Browser Anda bukan sandbox.</h2>
            <p>Asisten di server orang lain mulai dari nol. Tanpa cookies Anda. Tanpa histori. Tanpa sesi aplikasi kerja Anda. Kredensial Anda bukan bahan bakar asisten itu.</p>
            <p>Asisten yang benar-benar berguna harus melihat halaman yang sama dengan Anda: portal karyawan, dasbor internal, spreadsheet langganan. Semua itu hidup di satu tempat — browser Anda.</p>

            <div className="callout"><strong>Poinnya.</strong> Keunggulan bukan model yang lebih pintar; keunggulan adalah konteks yang sudah ada di browser Anda.</div>

            <h2 id="luar">Bukan otomasi dari luar.</h2>
            <p>Solusi lain memasang Chrome baru di server. Skrip ditulis di muka untuk tiap situs. Bekerja sampai tata letak berubah — lalu berhenti diam-diam.</p>
            <p>Navego memakai browser Anda, dengan sesi yang sudah ada. Halaman dibaca apa adanya. Kolom ditemukan dari label. Tindakan dilakukan terhadapnya.</p>

            <div className="pull">Yang dibaca struktur halaman, bukan alamat tetap. Itu yang membuat satu perintah berlaku di situs yang belum pernah dilihat.</div>

            <h2 id="beda">Dua hal yang berbeda.</h2>
            <ul>
              <li><strong>Tab yang Anda tunjuk, bukan semua tab.</strong> Kerja hanya pada <code>tabId</code> yang Anda sebut. Halaman pribadi dan <code>chrome://</code> ditolak.</li>
              <li><strong>Kata sandi bukan bahan bakar.</strong> Kolom password, kode sekali pakai, PIN, dan kartu selalu ditolak. Asisten berhenti dan menunggu Anda.</li>
              <li><strong>Hasil berupa berkas.</strong> Pekerjaan berakhir sebagai <code>.xlsx</code>, <code>.docx</code>, <code>.pptx</code>, atau <code>.csv</code> — bukan jawaban di layar yang harus Anda salin.</li>
              <li><strong>Harga sebelum mulai.</strong> Semua harga plan tampil di halaman Harga sebelum Anda membayar; tidak ada tagihan tersembunyi per pekerjaan.</li>
            </ul>

            <figure className="figure">
              <div className="diagram">
                <span className="node">Perintah Anda</span>
                <span className="arrow">→</span>
                <span className="node">Tab yang ditunjuk</span>
                <span className="arrow">→</span>
                <span className="node">Berkas di folder</span>
              </div>
              <figcaption>Satu alur, tiga titik yang bisa Anda periksa sendiri.</figcaption>
            </figure>

            <h2 id="bahasa">Bahasa Indonesia, bukan terjemahan.</h2>
            <p>Pengguna pertama produk ini bekerja di kantor Indonesia: portal, dasbor, spreadsheet, dan dokumen berbahasa Indonesia. Memerintah asisten dalam bahasa kedua menambah gesekan yang tidak perlu.</p>

            <h2 id="batas">Yang belum bisa, jujur.</h2>
            <p>Navego belum berjalan di Firefox dan Safari — fitur yang dibutuhkan ekstensi tidak tersedia di sana. Extension-nya juga belum ada di Chrome Web Store; pemasangan sementara lewat Load unpacked atau satu klik di Windows lewat berkas kebijakan yang dijelaskan di <Link to="/unduh">halaman Unduh</Link>.</p>
            <p>Ini alat yang sedang tumbuh. Batasannya disebutkan apa adanya, bukan disembunyikan di halaman syarat.</p>

            <div className="card card-cta mt-7">
              <div>
                <h2 className="m-0">Coba sendiri.</h2>
                <p className="text-muted-2">Pasang, tunjuk satu tab, tulis satu perintah.</p>
              </div>
              <Link className="btn btn-solid" to="/unduh">Pasang gratis</Link>
            </div>
          </div>
        </div>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
