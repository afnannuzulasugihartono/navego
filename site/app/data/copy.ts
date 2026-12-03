export const COPY = {
  productLine: 'Chrome Anda yang sudah masuk. Satu perintah. Satu berkas di komputer Anda.',
  priceLine: (price: number): string => `Mulai $${price} sekali bayar, berlaku satu bulan.`,
  proofLine: 'Kode MIT, paket npm, dan catatan lima kali jalan bisa Anda periksa.',
  firstAction: 'Lihat harga',
  eyebrow: 'Server MCP lokal · Windows, macOS, Linux',
  outcome: 'Hasilnya .xlsx, .docx, .pptx, atau PDF — bukan obrolan.',
  guardrails: ['Tidak membaca tab lain', 'Menolak kata sandi dan OTP', 'Tanpa eval, tanpa skrip'],
  steps: [
    'Pasang extension',
    'Masuk',
    'Pair browser',
    'Minta berkas'
  ]
} as const;
