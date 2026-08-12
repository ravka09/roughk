#!/usr/bin/env node
/**
 * Balikin payload.enc jadi src/payload.html — buat clone baru atau ganti laptop.
 *
 *   node unlock.mjs
 *
 * payload.enc itu backup terenkripsi dari seluruh aplikasi, jadi selama
 * lo inget passwordnya, source-nya nggak akan pernah hilang.
 */
import { createDecipheriv, pbkdf2Sync } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createInterface } from 'node:readline';

function ask(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const onData = (char) => {
      if (['\n', '\r', ''].includes(char.toString())) process.stdin.removeListener('data', onData);
      else process.stdout.write('\x1b[2K\x1b[200D' + question + '*'.repeat(rl.line.length));
    };
    process.stdin.on('data', onData);
    rl.question(question, (answer) => { rl.close(); process.stdout.write('\n'); resolve(answer); });
  });
}

if (!existsSync('payload.enc')) { console.error('\n  payload.enc nggak ketemu.\n'); process.exit(1); }
const box = JSON.parse(readFileSync('payload.enc', 'utf8'));

const pw = await ask('\n  Password: ');
const key = pbkdf2Sync(pw, Buffer.from(box.salt, 'base64'), box.iter, 32, 'sha256');
const raw = Buffer.from(box.ct, 'base64');
const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(box.iv, 'base64'));
decipher.setAuthTag(raw.subarray(raw.length - 16));

let plain;
try {
  plain = Buffer.concat([decipher.update(raw.subarray(0, raw.length - 16)), decipher.final()]);
} catch {
  console.error('\n  Password salah.\n');
  process.exit(1);
}

writeFileSync('src/payload.html', plain);
console.log(`\n  Kebuka → src/payload.html (${plain.length.toLocaleString('id-ID')} byte)\n`);
