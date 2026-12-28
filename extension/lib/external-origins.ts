import { SITE_ORIGINS } from './endpoints.js';

const DEV_ORIGINS = Object.freeze(['http://localhost:5173', 'http://127.0.0.1:5173', ...SITE_ORIGINS]);

export function originAllowed(from: unknown) {
  const value = String(from || '');
  for (const origin of DEV_ORIGINS) {
    if (value === origin || value.startsWith(`${origin}/`)) return true;
  }
  return false;
}
