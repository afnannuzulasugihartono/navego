import { index, route, type RouteConfig } from '@react-router/dev/routes';






const PAGES: Array<[path: string, file: string, id: string]> = [
  ['beranda', './routes/beranda.tsx', 'beranda'],
  ['en', './routes/en.tsx', 'en'],
  ['pt', './routes/locale.tsx', 'pt'],
  ['de', './routes/locale.tsx', 'de'],
  ['fr', './routes/locale.tsx', 'fr'],
  ['es', './routes/locale.tsx', 'es'],
  ['ar', './routes/locale.tsx', 'ar'],
  ['fitur', './routes/fitur.tsx', 'fitur'],
  ['harga', './routes/harga.tsx', 'harga'],
  ['en/harga', './routes/en-harga.tsx', 'en/harga'],
  ['unduh', './routes/unduh.tsx', 'unduh'],
  ['en/unduh', './routes/en-unduh.tsx', 'en/unduh'],
  ['masuk', './routes/masuk.tsx', 'masuk'],
  ['panduan-mcp-chrome-login', './routes/panduan-mcp-chrome-login.tsx', 'panduan-mcp-chrome-login'],
  ['docs', './routes/docs.tsx', 'docs'],
  ['mcp', './routes/mcp.tsx', 'mcp'],
  ['dukungan', './routes/dukungan.tsx', 'dukungan'],
  ['bandingkan', './routes/bandingkan.tsx', 'bandingkan'],
  ['changelog', './routes/changelog.tsx', 'changelog'],
  ['faq', './routes/faq.tsx', 'faq'],
  ['keamanan', './routes/keamanan.tsx', 'keamanan'],
  ['metodologi', './routes/metodologi.tsx', 'metodologi'],
  ['privasi', './routes/privasi.tsx', 'privasi'],
  ['syarat', './routes/syarat.tsx', 'syarat'],
  ['akun', './routes/akun.tsx', 'akun'],
  ['dashboard', './routes/dashboard.tsx', 'dashboard'],
  ['artikel', './routes/artikel.tsx', 'artikel'],
  ['artikel/ai-browser-indonesia', './routes/artikel-ai-browser-indonesia.tsx', 'artikel-ai-browser-indonesia'],
  ['oauth/consent', './routes/consent.tsx', 'oauth-consent'],
];

export default [
  index('./routes/index.tsx'),
  ...PAGES.map(([path, file, id]) => route(path, file, { id: `routes/${id}` })),
  route('*', './routes/notfound.tsx', { id: 'catch-all' }),
] satisfies RouteConfig;
