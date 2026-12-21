// private/hints.txt（1行に1つ、6行）を暗号化して js/hints.js を作ります。
// 使い方: node tools/encode-hints.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const KEY = 'kei-merry-xmas-2026';
const root = new URL('..', import.meta.url);
const lines = readFileSync(new URL('private/hints.txt', root), 'utf8')
  .split('\n').map(s => s.trim()).filter(Boolean);
if (lines.length !== 6) { console.error(`ヒントは6行必要です（今は${lines.length}行）`); process.exit(1); }
const enc = s => Buffer.from([...Buffer.from(s, 'utf8')].map((b, i) => b ^ KEY.charCodeAt(i % KEY.length))).toString('base64');
const out = `// 自動生成ファイル（tools/encode-hints.mjs）。直接編集しないでください。
const K = ${JSON.stringify(KEY)};
export const HINTS = ${JSON.stringify(lines.map(enc), null, 2)};
export function decodeHint(s) {
  const bin = atob(s);
  const bytes = Uint8Array.from(bin, (c, i) => c.charCodeAt(0) ^ K.charCodeAt(i % K.length));
  return new TextDecoder().decode(bytes);
}
`;
writeFileSync(new URL('js/hints.js', root), out);
console.log('js/hints.js を更新しました:', lines.length, '件');
