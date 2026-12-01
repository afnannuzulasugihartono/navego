




import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = new URL('../../', import.meta.url);
const localDir = path.join(root.pathname.replace(/^\/(?=[A-Za-z]:)/, ''), 'local');

const FORBIDDEN_SYMBOLS = [
  'isDocsDocument',
  'DOCS_COPY_EXPRESSION',
  'LOCAL_CARET_EXPRESSION',
  'CARET_TOLERANCE_PX',
  'CARET_SCROLL_ATTEMPTS',
  'SCROLL_MARK',
  'kix-canvas',
  'kix-cursor',
  'kix-appview',
  'docs-texteventtarget'
];

const FORBIDDEN_HOSTS = [
  'docs.google.com',
  'sheets.google.com',
  'slides.google.com'
];

const localFiles = () => fs.readdirSync(localDir, { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
  .map((entry) => entry.name);

test('no file in local/ names a site or a site selector', () => {
  const offenders = [];
  for (const name of localFiles()) {
    const body = fs.readFileSync(path.join(localDir, name), 'utf8');
    for (const needle of FORBIDDEN_SYMBOLS) {
      if (body.includes(needle)) offenders.push(`${name} carries ${needle}`);
    }
  }
  assert.deepEqual(offenders, [], `the drive must not know a site by name:\n${offenders.join('\n')}`);
});

test('no file in local/ matches a url against a site', () => {
  const offenders = [];
  for (const name of localFiles()) {
    const body = fs.readFileSync(path.join(localDir, name), 'utf8');
    for (const host of FORBIDDEN_HOSTS) {
      if (body.includes(host)) offenders.push(`${name} names ${host}`);
    }
  }
  assert.deepEqual(offenders, [], `a url match is the per-site code this gate exists to bar:\n${offenders.join('\n')}`);
});
