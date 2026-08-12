#!/usr/bin/env node
/**
 * Kunci src/payload.html jadi payload.enc pakai password.
 *
 *   node setpass.mjs
 *
 * AES-256-GCM, kunci diturunkan dari password lewat PBKDF2-HMAC-SHA256
 * 600.000 iterasi. Passwordnya nggak pernah disimpan di mana pun — yang
 * ditulis ke disk cuma salt, IV, dan ciphertext.
 */
import { createCipheriv, pbkdf2Sync, randomBytes, randomInt } from 'node:crypto';
import { chmodSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline';

const ITER = 600000;
const MIN = 12;
const GENERATE = process.argv.includes('--generate');
const PWFILE = 'PASSWORD.txt';

/* Alfabet tanpa karakter yang gampang ketuker: nggak ada i, l, o, 0, 1. */
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';
function makePassphrase() {
  const groups = [];
  for (let g = 0; g < 6; g++) {
    let s = '';
    for (let i = 0; i < 4; i++) s += ALPHA[randomInt(ALPHA.length)];
    groups.push(s);
  }
  return groups.join('-'); // 24 karakter acak ≈ 119 bit entropi
}

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      const onData = (char) => {
        if (['\n', '\r', ''].includes(char.toString())) process.stdin.removeListener('data', onData);
        else process.stdout.write('\x1b[2K\x1b[200D' + question + '*'.repeat(rl.line.length));
      };
      process.stdin.on('data', onData);
    }
    rl.question(question, (answer) => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer); });
  });
}

if (!existsSync('src/payload.html')) {
  console.error('\n  src/payload.html nggak ketemu.');
  console.error('  Kalau ini clone baru, buka dulu backup-nya: node unlock.mjs\n');
  process.exit(1);
}

console.log('\n  Kunci RoughK');
console.log('  ────────────');
console.log('  Password ini satu-satunya cara buka datanya. Nggak ada reset,');
console.log('  nggak ada "lupa password" — kalau ilang, payload.enc jadi sampah.');
console.log(`  Pakai passphrase, minimal ${MIN} karakter.\n`);

let pw;
if (GENERATE) {
  pw = makePassphrase();
  writeFileSync(PWFILE, pw + '\n', { mode: 0o600 });
  chmodSync(PWFILE, 0o600);
  console.log(`  Password dibikinin dan ditulis ke ${PWFILE} (cuma bisa dibaca lo).`);
  console.log('  Sengaja nggak dicetak di sini biar nggak nyangkut di log terminal.\n');
} else {
  pw = await ask('  Password baru: ', true);
  if (pw.length < MIN) { console.error(`\n  Kependekan — minimal ${MIN} karakter.\n`); process.exit(1); }
  const pw2 = await ask('  Ulangi:        ', true);
  if (pw !== pw2) { console.error('\n  Nggak sama. Nggak ada yang diubah.\n'); process.exit(1); }
}

const plain = readFileSync('src/payload.html');
const salt = randomBytes(16);
const iv = randomBytes(12);
const key = pbkdf2Sync(pw, salt, ITER, 32, 'sha256');
const cipher = createCipheriv('aes-256-gcm', key, iv);
const ct = Buffer.concat([cipher.update(plain), cipher.final(), cipher.getAuthTag()]);

writeFileSync('payload.enc', JSON.stringify({
  v: 1, alg: 'AES-256-GCM', kdf: 'PBKDF2-SHA256', iter: ITER,
  salt: salt.toString('base64'), iv: iv.toString('base64'), ct: ct.toString('base64'),
}));

console.log(`\n  Terkunci. ${plain.length.toLocaleString('id-ID')} byte → payload.enc (${ct.length.toLocaleString('id-ID')} byte ciphertext)`);

try {
  execFileSync('python3', ['build.py'], { stdio: 'inherit' });
} catch {
  console.log('  (build.py gagal jalan — jalanin manual: python3 build.py)');
}

if (GENERATE) {
  console.log(`\n  Buka ${PWFILE}, pindahin ke password manager, terus hapus filenya.`);
  console.log('  File itu udah di-gitignore, tapi tetap plaintext di disk.');
}
console.log('\n  Selanjutnya: commit payload.enc terus push. Plaintext-nya tetap di mesin ini doang.\n');
