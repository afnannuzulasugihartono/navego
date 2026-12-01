




















export function stripComments(src: any, kind: any) {
  const out = [];
  let i = 0;

  let state = 'code';

  let lineBlank = true;

  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];

    if (state === 'code') {
      if (ch === '\n') {
        out.push(ch);
        lineBlank = true;
        i += 1;
        continue;
      }
      if (kind !== 'sql' && ch === '/' && next === '/' && lineBlank) {
        state = 'line';
        out.push(' ', ' ');
        i += 2;
        continue;
      }
      if (kind === 'sql' && ch === '-' && next === '-') {
        state = 'line';
        out.push(' ', ' ');
        i += 2;
        continue;
      }
      if (ch === '/' && next === '*') {
        state = 'block';
        out.push(' ', ' ');
        i += 2;
        continue;
      }
      if (ch === "'") state = 'sq';
      else if (ch === '"') state = 'dq';
      else if (ch === '`') state = 'bt';
      if (!/\s/.test(ch)) lineBlank = false;
      out.push(ch);
      i += 1;
      continue;
    }

    if (state === 'line') {
      if (ch === '\n') {
        state = 'code';
        lineBlank = true;
        out.push(ch);
      } else {
        out.push(' ');
      }
      i += 1;
      continue;
    }

    if (state === 'block') {
      if (ch === '*' && next === '/') {
        out.push(' ', ' ');
        i += 2;
        state = 'code';
        continue;
      }
      if (ch === '\n') lineBlank = true;
      out.push(ch === '\n' ? '\n' : ' ');
      i += 1;
      continue;
    }

    if (ch === '\\') {
      out.push(ch, next ?? '');
      i += 2;
      continue;
    }
    if ((state === 'sq' && ch === "'") || (state === 'dq' && ch === '"') || (state === 'bt' && ch === '`')) {
      state = 'code';
    }
    if (ch === '\n') {
      lineBlank = true;
      if (state !== 'bt') state = 'code';
    } else if (!/\s/.test(ch)) {
      lineBlank = false;
    }
    out.push(ch);
    i += 1;
  }
  return out.join('');
}
