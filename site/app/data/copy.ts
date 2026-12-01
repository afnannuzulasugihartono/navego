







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
