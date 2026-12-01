





import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const target = path.join(repo, 'extension');

if (!fs.existsSync(path.join(repo, 'node_modules', 'typescript'))) {
  console.error('build-extension: typescript is not installed; run npm ci first.');
  process.exit(1);
}





function* walk(dir: string): Generator<string, void, unknown> {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

const removed = [];
const refused = [];
const sourceCount = (() => {
  let n = 0;
  for (const file of walk(target)) if (file.endsWith('.ts')) n += 1;
  return n;
})();

if (sourceCount === 0) {
  console.error('build-extension: refusing to compile - extension/ carries no .ts sources yet; the folder converts fully or not at all.');
  process.exit(1);
}

for (const file of walk(target)) {
  if (!file.endsWith('.js')) continue;
  const hasSource = fs.existsSync(file.replace(/\.js$/, '.ts'));
  if (hasSource) { fs.rmSync(file); removed.push(path.relative(target, file).split(path.sep).join('/')); }
  else refused.push(path.relative(target, file).split(path.sep).join('/'));
}

if (refused.length) {
  console.error(`build-extension: refusing to compile - these .js files have no .ts source beside them:\n  ${refused.join('\n  ')}`);
  process.exit(1);
}

execFileSync(process.execPath, [path.join(repo, 'node_modules', 'typescript', 'bin', 'tsc'), '-p', path.join(repo, 'tsconfig.extension.json')], { cwd: repo, stdio: 'inherit' });






const CLASSIC_EXTRAS = ['lib/statement-file.js', 'content/record-main.js'];
const manifest = JSON.parse(fs.readFileSync(path.join(target, 'manifest.json'), 'utf8'));
const classicScripts = [...CLASSIC_EXTRAS];
for (const entry of manifest.content_scripts ?? []) {
  for (const js of entry.js ?? []) classicScripts.push(js);
}
for (const rel of classicScripts) {
  const file = path.join(target, rel);
  if (!fs.existsSync(file)) {
    console.error(`build-extension: refusing to finish - the classic script ${rel} is named by the manifest but is missing from the emit`);
    process.exit(1);
  }
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const withoutMarker = text.replace(/\nexport \{\};\s*$/, '\n');
  if (withoutMarker !== text) fs.writeFileSync(file, withoutMarker, 'utf8');
}

process.stderr.write('build-extension: compiled extension/ into bespoke .js beside each source\n');
