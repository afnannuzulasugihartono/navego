import type { Config } from '@react-router/dev/config';






export default {
  ssr: false,
  prerender: [
    '/',
    '/beranda',
    '/en',
    '/pt',
    '/de',
    '/fr',
    '/es',
    '/ar',
    '/fitur',
    '/harga',
    '/en/harga',
    '/unduh',
    '/en/unduh',
    '/masuk',
    '/panduan-mcp-chrome-login',
    '/docs',
    '/mcp',
    '/dukungan',
    '/bandingkan',
    '/changelog',
    '/faq',
    '/keamanan',
    '/metodologi',
    '/privasi',
    '/syarat',
    '/akun',
    '/404',
    '/oauth/consent',
    '/dashboard',
    '/artikel',
    '/artikel/ai-browser-indonesia'
  ]
} satisfies Config;
