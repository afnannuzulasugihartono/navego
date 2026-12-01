









import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const target = path.join(repo, 'local', 'lib');

const FILES = [
  { from: path.join('extension', 'lib'), names: ['socket-protocol.js', 'endpoints.js'] },
];

fs.mkdirSync(target, { recursive: true });
let written = 0;
for (const { from, names } of FILES) {
  for (const name of names) {
    const raw = fs.readFileSync(path.join(repo, from, name), 'utf8');
    fs.writeFileSync(path.join(target, name), raw, 'utf8');
    written += 1;
  }
}

process.stderr.write(`pack-mcp: wrote ${written} modules into local/lib\n`);
