// @last-edited: 2026-11-30 UTC+7.
// @title: copy - the one voice every site surface imports.
// @state: failing before copy.ts exists, passing after the canonical strings are defined.
// @dependencies: tests/site/copy-single-source.test.ts.

// One sentence per idea.
// A route that needs the sentence imports it instead of restating it.

export const COPY = {
  productLine: 'Agent AI di Chrome yang sudah masuk: satu perintah, satu berkas.',
  priceLine: (price: number): string => `Mulai $${price} sekali bayar, berlaku satu bulan.`,
  proofLine: 'Kode MIT, paket npm, dan catatan lima kali jalan bisa Anda periksa.',
  firstAction: 'Lihat harga',
  steps: [
    'Pasang extension',
    'Masuk',
    'Pair browser',
    'Minta berkas'
  ]
} as const;
