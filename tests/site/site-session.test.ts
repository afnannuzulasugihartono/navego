








import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const auth = fs.readFileSync(path.join(root, 'site/app/lib/auth.ts'), 'utf8');
const chrome = fs.readFileSync(path.join(root, 'site/app/components/Chrome.tsx'), 'utf8');
const login = fs.readFileSync(path.join(root, 'site/app/routes/index.tsx'), 'utf8');

test('the session lives in localStorage, so it survives a tab close and a browser restart', () => {
  assert.match(auth, /browserGlobals\.localStorage\?\.setItem\(EMAIL_KEY, email\)/);
  assert.match(auth, /browserGlobals\.localStorage\.getItem\(EMAIL_KEY\)/);
  assert.match(auth, /const EMAIL_KEY = 'navego-session-email'/);
});

test('a remembered email without a token is not a session', () => {
  assert.match(auth, /if \(!browserGlobals\.localStorage\?\.getItem\(ACCESS_KEY\)\) return null;/);
});

test('the bar only claims a session the token can still carry', () => {
  assert.match(auth, /export async function sessionAccount\(\): Promise<string \| null> \{[\s\S]*?const proof = await proveSession\(stored\)/);
  assert.doesNotMatch(auth, /export async function sessionAccount\(\): Promise<string \| null> \{[\s\S]*?if \(remembered\) return remembered;/);
});

test('the header asks the session who the visitor is, and shows the dashboard when it knows', () => {
  assert.match(chrome, /sessionAccount\(\)/);
  assert.match(chrome, /to="\/dashboard"/);
  assert.match(chrome, /\{email \? \(/);
  assert.match(chrome, />Masuk</);
});

test('a sign-out clears the session and tells every tab', () => {
  assert.match(auth, /export function clearSession\(\) \{[\s\S]*?storeEmail\(null\);[\s\S]*?announceSession\(null\);/);
  assert.match(auth, /browserGlobals\.window\?\.dispatchEvent\(new CustomEvent\(SESSION_EVENT/);
  assert.match(auth, /browserGlobals\.window\?\.addEventListener\('storage', handler\)/);
});

test('a sign-in stores the account before it redirects', () => {
  assert.match(login, /storeEmail\(proof\.email as string\);/);
  assert.match(login, /announceSession\(proof\.email as string\);/);
});

test('the navbar never slides out of the viewport', () => {
  const css = fs.readFileSync(path.join(root, 'site/app/brand.css'), 'utf8');
  assert.doesNotMatch(css, /\.site-header \{ transform: translateY\(-100%\); \}/, 'the bar was caught half hidden, with the brand and the action pills cut by the hero');
  assert.doesNotMatch(css, /@container scroll-state\(\(scrolled: bottom\) and \(scrollable: top\)\)/, 'scroll position no longer controls whether the visitor can reach the header');
});
