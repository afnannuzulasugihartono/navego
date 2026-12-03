import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const read = (file: string): string => fs.readFileSync(path.join(root, file), 'utf8');

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16)
  };
}

function luminance({ r, g, b }: { r: number; g: number; b: number }): number {
  const channel = (value: number): number => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(foreground: string, background: string): number {
  const a = luminance(hexToRgb(foreground));
  const b = luminance(hexToRgb(background));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const token = (name: string): string => {
  const match = read('site/app/tokens.css').match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,6})`));
  assert.ok(match, `tokens.css declares --${name}`);
  return match[1] as string;
};

test('body text and muted text clear WCAG AA on the page background', () => {
  const ground = token('ground');
  for (const name of ['ink', 'ink-2', 'muted', 'muted-2']) {
    const ratio = contrast(token(name), ground);
    assert.ok(ratio >= 4.5, `--${name} is ${ratio.toFixed(2)}:1 on --ground, below the 4.5:1 AA floor`);
  }
});

test('the label text beat sits inside AA instead of being a decorative tint', () => {
  const ground = token('ground');
  for (const text of [read('site/app/components/hero.css'), read('site/app/brand.css')]) {
    for (const match of text.matchAll(/\.eyebrow[^{]*\{[^}]*color:\s*(#[0-9a-fA-F]{3,6})/g)) {
      const ratio = contrast(match[1] as string, ground);
      assert.ok(ratio >= 4.5, `eyebrow colour ${match[1]} is ${ratio.toFixed(2)}:1 on --ground, below AA`);
    }
  }
});

test('links in the quiet navigation carry a 24px target so a finger can hit them', () => {
  for (const file of ['site/app/components/hero.css', 'site/app/brand.css', 'site/app/components/consent-banner.css']) {
    const text = read(file);
    for (const match of text.matchAll(/min-block-size:\s*(1\.[0-9]+rem|2rem)/g)) {
      const rem = parseFloat(match[1] as string);
      assert.ok(rem >= 1.5, `${file} declares a ${rem}rem target, below the 24px floor`);
    }
  }
  const hero = read('site/app/components/hero.css');
  assert.match(hero, /\.site-footer li a[\s\S]{0,160}?min-block-size:\s*1\.75rem/, 'footer links keep a 28px target');
  assert.match(hero, /\.note a,[\s\S]{0,80}?min-block-size/, 'inline links in prose keep a target');
});
