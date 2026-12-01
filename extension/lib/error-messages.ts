












const KNOWN = new Map([
  ['Pairing failed.', 'Pairing gagal. Periksa kode lalu coba lagi.'],
  ['Unable to update tab privacy.', 'Tab ini tidak bisa diperbarui. Muat ulang halaman lalu coba lagi.'],
  ['Invalid pairing code.', 'Kode pairing itu tidak valid. Periksa kode lalu coba lagi.'],
  ['Invalid tabId.', 'Tab ini tidak bisa diperbarui. Muat ulang halaman lalu coba lagi.'],
  ['Invalid bridge URL.', 'Alamat bridge tidak valid. Periksa alamat lalu coba lagi.'],
  [
    'Enter an https:// URL or leave empty to reset.',
    'Masukkan alamat https://, atau kosongkan untuk memakai bridge bawaan.',
  ],
  [
    'Log level must be debug, warn, or error.',
    'Pilih level log: debug, warn, atau error.',
  ],
  [
    'Enter an https:// URL for the model endpoint, or a loopback http:// address for a local model.',
    'Masukkan alamat https:// untuk endpoint model, atau alamat http:// loopback bila model berjalan di mesin ini.',
  ],
  [
    'Enter a model name of 1 to 120 characters.',
    'Masukkan nama model dari providermu, hingga 120 karakter.',
  ],
]);

const GENERIC = 'Terjadi kesalahan. Jalankan uji mandiri, lalu periksa koneksi.';

export function userErrorMessage(value: unknown) {
  const text = typeof value === 'string' ? value : String(value ?? '');
  if (KNOWN.has(text)) return KNOWN.get(text);
  return GENERIC;
}
