




import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync('site/app/routes/dashboard.tsx', 'utf8');

test('dashboard carries no product or pricing marketing copy', () => {
  for (const phrase of ['Navego adalah', 'Satu perintah', 'Lihat harga', 'Belum punya plan']) {
    assert.ok(!page.includes(phrase), `dashboard does not say "${phrase}"`);
  }
  assert.ok((page.match(/to="\/harga"/g) ?? []).length <= 2, 'at most two contextual pricing links');
});

test('the funnel panel note is one scannable line', () => {
  const note = page.split('\n').find((line) => line.includes('panel-note') && line.includes('browser')) ?? '';
  assert.ok(note.length > 0, 'the funnel note still exists');
  assert.ok(note.length < 120, `the funnel note is ${note.length} characters, too long to scan`);
  assert.ok(!note.includes('Dihitung per browser pengunjung'), 'the old long explanation is gone');
});
