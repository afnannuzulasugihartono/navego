




import crypto from 'node:crypto';
import { commentLineMask } from './comment-format.ts';






export function sha256ContractSource(input: string | Buffer, ext = '.ts') {
  const text = (Buffer.isBuffer(input) ? input.toString('utf8') : String(input)).replace(/\r\n/g, '\n');
  const mask = commentLineMask(text, ext);
  const code = text.split('\n')
    .filter((_line, index) => !mask[index])
    .join('\n')
    .replace(/\s+/g, ' ')
    .trim();
  return crypto.createHash('sha256').update(code, 'utf8').digest('hex');
}
