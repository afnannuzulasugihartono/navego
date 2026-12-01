







import { SITE_ORIGIN } from './endpoints.js';

const DEV_ORIGINS = Object.freeze(['http://localhost:5173', 'http://127.0.0.1:5173']);

export function originAllowed(from: unknown) {
  const value = String(from || '');
  if (value === SITE_ORIGIN) return true;
  if (value.startsWith(`${SITE_ORIGIN}/`)) return true;
  return DEV_ORIGINS.some((origin) => value === origin || value.startsWith(`${origin}/`));
}
