// @last-edited: 2026-11-29 UTC+7.
// @title: the landing hero states the whole path under the install command, not just the promise.
// @state: failing against the old one-command-plus-caveat hero, passing once the real sequence is under the command.
// @dependencies: node:test, node:assert, node:fs.

// The hero promised "one command, then a file" but only showed the command and a degraded-until-pairing caveat.
// The three steps that make the command produce a file lived on /unduh, where the price decision was not being made.
// This pins the same honest sequence to the hero, without inventing a trial, a refund or a new platform claim.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../../site/app/routes/index.tsx', import.meta.url), 'utf8');

const heroOf = (text: string): string => {
  const start = text.indexOf('<section className="page-hero"');
  const end = text.indexOf('</section>', start);
  assert.ok(start >= 0 && end > start, 'the landing page must have a readable hero');
  return text.slice(start, end);
};

const SEQUENCE = '<strong>Langkah berikutnya:</strong> 1. jalankan perintah di atas untuk memasang extension; '
  + '2. <Link to="/masuk">Masuk</Link> dengan Google, GitHub, atau tautan email; '
  + '3. buka <Link to="/dashboard">dashboard</Link> → Pairing → Pasangkan browser ini; '
  + '4. tugas pertama Anda menghasilkan berkas di komputer Anda.';

test('the hero states install, sign in at /masuk, pair at /dashboard, then a local file', () => {
  const hero = heroOf(source);
  assert.ok(hero.includes(SEQUENCE), 'the exact four-step sequence must appear under the command in the hero');
  assert.match(hero, /<strong>Langkah berikutnya:<\/strong>/);
  assert.match(hero, /1\. jalankan perintah di atas untuk memasang extension/);
  assert.match(hero, /to="\/masuk">Masuk<\/Link>/);
  assert.match(hero, /to="\/dashboard">dashboard<\/Link>/);
  assert.match(hero, /tugas pertama Anda menghasilkan berkas di komputer Anda/);
});

test('the sequence sits directly under the command, inside the anonymous branch', () => {
  const hero = heroOf(source);
  const command = hero.indexOf('WINDOWS_INSTALL_COMMAND');
  const sequence = hero.indexOf('Langkah berikutnya:');
  const doctor = hero.indexOf('npx -y navego doctor');
  assert.ok(command >= 0 && sequence > command && doctor > sequence,
    'order: command, then the four steps, then the doctor caveat');

  const branchStart = source.indexOf("{phase === 'form' ? (");
  const branchEnd = source.indexOf(') : null}', branchStart);
  const copy = source.indexOf('<CopyCommand', branchStart);
  const steps = source.indexOf('Langkah berikutnya:', branchStart);
  assert.ok(branchStart >= 0 && branchEnd > branchStart, 'the anonymous phase branch must exist');
  assert.ok(copy > branchStart && steps > copy && steps < branchEnd,
    'the steps belong to the anonymous phase, after the copyable command');
});

test('the doctor caveat, policy warning and every other hero claim survive unchanged', () => {
  const hero = heroOf(source);
  assert.match(hero, /npx -y navego doctor/);
  assert.match(hero, /setelah signing in dan pairing, doctor menampilkan paket dan jatah/);
  assert.match(hero, /di mesin baru, statusnya degraded sampai signing in dan pairing selesai/);
  assert.match(hero, /Di Windows, perintah ini menulis policy HKCU/);
  assert.match(hero, /tidak bisa dicabut/);
  assert.match(hero, /hapus nilai policy/i);
  assert.match(hero, /to="\/harga"[\s\S]{0,160}?Lihat harga<\/Link>/);
  assert.match(hero, /2 dari 5/);
  assert.match(hero, /578\.104 byte/);
  assert.match(hero, /Sesi Anda tetap di perangkat Anda/);
});

test('the added copy invents no trial, testimonial, refund or scarcity', () => {
  const hero = heroOf(source);
  assert.doesNotMatch(hero, /gratis|uji coba gratis|free trial|testimonial/i);
  assert.doesNotMatch(hero, /uang kembali|refund|garansi uang/i);
  assert.doesNotMatch(hero, /terbatas|segera habis|hanya hari ini/i);
  assert.doesNotMatch(hero, /iex[\s\S]{0,600}iex/, 'no second shell command was added');
});
