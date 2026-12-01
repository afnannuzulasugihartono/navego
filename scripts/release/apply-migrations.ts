







import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';

const REF = process.env.SUPABASE_PROJECT_REF || 'nenmkmtvjremqphfqnfw';
const token = process.env.SUPABASE_ACCESS_TOKEN;
const TOKEN_MIN_LENGTH = 8;
const REF_PATTERN = /^[a-z0-9]{20}$/;



if (!token || token.trim().length < TOKEN_MIN_LENGTH) {
  process.stderr.write(`SUPABASE_ACCESS_TOKEN is not set or too short for a Supabase PAT (minimum ${TOKEN_MIN_LENGTH} characters).\n`);
  process.exit(2);
}
if (process.env.SUPABASE_PROJECT_REF !== undefined && !REF_PATTERN.test(REF)) {
  process.stderr.write(`SUPABASE_PROJECT_REF is malformed (${REF}); it must be the 20-character project reference, or unset to use the built-in project.\n`);
  process.exit(2);
}

const files = process.argv.slice(2);
if (!files.length) {
  process.stderr.write('usage: node scripts/release/apply-migrations.ts <file> [...]\n');
  process.exit(2);
}





const trimUnderscores = (text: string): string => {
  let start = 0;
  let end = text.length;
  while (start < end && text[start] === '_') start += 1;
  while (end > start && text[end - 1] === '_') end -= 1;
  return text.slice(start, end);
};

const slug = (name: string): string => trimUnderscores(name.replace(/[^a-z0-9]+/gi, '_').toLowerCase()).slice(0, 60);

for (const file of files) {
  const query = await readFile(file, 'utf8');
  const name = slug(basename(file).replace(/\.sql$/, ''));
  const response = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query })
  });
  const body = await response.text();
  if (!response.ok) {
    process.stderr.write(`FAILED ${basename(file)}: ${response.status} ${body.slice(0, 400)}\n`);
    process.exit(1);
  }
  process.stdout.write(`applied ${basename(file)} as ${name}\n`);
}
