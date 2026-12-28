// decisions.json -> D35, D36 (no eyebrows, h1 first)
// decisions.json -> site-structured-data-01, site-answer-first-01



import { Link } from 'react-router';
import { seoMeta } from '../lib/seo.js';
import { SiteFooter, SiteHeader } from '../components/Chrome';
import { jsonLd } from '../lib/json-ld.js';
import { faqPage } from '../lib/structured-data.js';

export function meta() {
  return seoMeta({
    title: 'FAQ — Navego',
    description: 'Jawaban jujur untuk pertanyaan yang paling sering: apa itu Navego, browser apa yang didukung, berapa harganya, kapan kata sandi ditolak, dan bagaimana cara berhenti.',
    path: '/faq'
  });
}

const QA = [
  ['produk', 'Apa itu Navego, satu kalimat?', 'Asisten AI di dalam browser Anda: Anda bicara, Navego membaca halaman yang terbuka, mengisi formulir, dan menyimpan hasilnya sebagai berkas di folder Anda.'],
  ['browser', 'Browser apa saja yang didukung?', 'Chrome, Edge, Brave, Opera, dan Vivaldi — manifest V3, satu berkas .zip atau .reg per mesin. Google (Docs, Sheets, Maps, YouTube) yang paling diprioritaskan; yang lain menyusul lewat primitive yang sama.'],
  ['harga', 'Berapa harganya, dan bagaimana cara membayarnya?', 'USD, sekali beli: $1–$9 per bulan (Asia/Arab/Afrika) dan $1/$9/$17 (6 bulan)/$33 (1 tahun) di Eropa & AS. Pembayaran lewat PayPal, juga tanpa akun; setelah masuk, klaim order Anda di halaman harga. Tidak ada plan gratis; pemasangan ekstensinya gratis — unduh, coba, putuskan berlangganan setelah hasilnya ada.'],
  ['klik', 'Apakah Navego bisa membaca kata sandi saya?', 'Tidak. Kolom password, PIN, OTP/2FA, CVV/CVC selalu ditolak — bukan disembunyikan, ditolak. Navego juga tidak pernah mengisi file upload, tidak menyentuh tab pribadi, dan tidak menjalankan kode dari halaman mana pun.'],
  ['data', 'Apa yang dikirim ke server?', 'Device pairing, antrian perintah, dan hasilnya — lewat Supabase dengan token yang diverifikasi. Isi halaman Anda tidak dikirim ke mana pun kecuali ke model yang Anda konfigurasikan sendiri, dan hanya berupa tujuan (maks 1.200 karakter) plus potongan halaman (maks 1.200 karakter, maks 40 elemen).'],
  ['akun', 'Apakah saya perlu akun?', 'Untuk membeli plan, tidak perlu: bayar lewat PayPal tanpa akun, lalu masuk dan klaim order Anda di harga. Dashboard dan pairing device tetap memakai akun. Untuk pemakaian lokal lewat pairing device, device Anda yang punya izin, bukan orang lain.'],
  ['kuota', 'Apa yang terjadi kalau kuotanya habis?', 'Hari itu Anda berhenti; besoknya kuota penuh lagi. Pekerjaan yang gagal tidak memotong kuota secara proporsional, dan tidak pernah ada yang ditagih tanpa pekerjaan terkirim.'],
  ['gagal', 'Kalau pekerjaannya gagal di tengah jalan, saya dirugikan?', 'Pekerjaan yang berhenti karena alasan di luar kendali Anda tidak mengurangi kuota harian secara proporsional. Kuota yang sudah terpakai tetap terpakai — itu sifat penghitungan harian, bukan meteran.'],
  ['verifikasi', 'Pembayaran dikonfirmasi tapi plan belum aktif?', 'Buka halaman harga di browser yang sama, masuk, lalu pilih Klaim pesanan saya. Order yang menunggu ditampilkan di bagian atas halaman. Jika PayPal masih memproses, tunggu konfirmasi lalu muat ulang. Jika tetap gagal, hubungi dukungan dengan order ID Anda — itu cukup untuk ditelusuri manual.'],
  ['berhenti', 'Bagaimana cara berhenti?', 'Tidak ada yang perlu dibatalkan: plan USD tidak diperpanjang otomatis. Berhenti memakai = berhenti membayar. Hapus ekstensi dari chrome://extensions, cabut device di Dashboard, dan selesai.'],
  ['sla', 'Berapa lama dukungan menjawab?', 'Tidak ada SLA yang dipublikasikan hari ini — jujur saja: dukungan dijawab lewat email dan isu GitHub, biasanya dalam satu dua hari kerja, tetapi tidak ada jaminan tertulis. Kalau Anda membutuhkan jaminan, sampaikan kebutuhan itu sebelum membeli.'],
  ['stok', 'Apakah fitur X ada?', 'Kalau belum ada di halaman Fitur, belum ada. Jangan anggap ada dari namanya: setiap kemampuan di situs ini punya tes di repositori atau tidak disebut.']
] as const;

export default function Faq() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqPage(QA.map(([, q, a]) => ({ q, a })))) }} />
      <SiteHeader current="/faq" />
      <main id="main">
        <section className="page-hero">
          <div className="wrap">
            <h1>Pertanyaan yang wajar diajukan.</h1>
            <p className="lede">Dua belas jawaban, apa adanya — termasuk yang tidak menguntungkan kami.</p>
            <p className="note"><strong>Jawaban singkat:</strong> Navego menghubungkan asisten AI Anda ke Chrome yang sudah Anda masuki lewat server MCP lokal; ia membaca halaman, mengisi formulir, dan menyimpan hasilnya sebagai berkas di komputer Anda.</p>
          </div>
        </section>

        <section className="band" aria-labelledby="faqTitle">
          <div className="wrap">
            <h2 id="faqTitle" className="section-title mb-5">Tanya jawab.</h2>
            <div className="faq">
              {QA.map(([id, q, a]) => (
                <details key={id} id={id}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="band">
          <div className="wrap">
            <div className="cta-band">
              <h2 className="section-title text-on-dark">Masih ada yang kurang jelas?</h2>
              <p>Baca dokumentasi lengkapnya, atau kirim pertanyaan lewat email dengan langkah yang Anda coba.</p>
              <div className="hero-cta mt-2">
                <Link className="btn btn-solid" to="/docs">Buka docs</Link>
                <Link className="btn btn-ghost" to="/dukungan">Dukungan</Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
