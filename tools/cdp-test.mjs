#!/usr/bin/env node
/**
 * Driver tes lewat Chrome DevTools Protocol — dipakai karena WebCrypto
 * nggak pernah selesai di bawah --virtual-time-budget, jadi tes gate
 * butuh browser yang jalan pakai waktu asli.
 *
 *   node tools/cdp-test.mjs <url> <file-skrip-tes.js>
 *
 * Skrip tesnya harus berupa async IIFE yang me-return array string hasil.
 */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9333 + (process.pid % 200);
const [url, scriptFile, size] = process.argv.slice(2);

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--allow-file-access-from-files', `--remote-debugging-port=${PORT}`,
  `--user-data-dir=/tmp/cdp-${process.pid}`, `--window-size=${size || '420,900'}`, 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function targets() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await r.json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page;
    } catch {}
    await sleep(250);
  }
  throw new Error('Chrome nggak pernah siap');
}

let id = 0;
function rpc(ws, method, params = {}) {
  return new Promise((resolve, reject) => {
    const mine = ++id;
    const onMsg = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id !== mine) return;
      ws.removeEventListener('message', onMsg);
      m.error ? reject(new Error(m.error.message)) : resolve(m.result);
    };
    ws.addEventListener('message', onMsg);
    ws.send(JSON.stringify({ id: mine, method, params }));
  });
}

try {
  const page = await targets();
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  await rpc(ws, 'Page.enable');
  await rpc(ws, 'Page.navigate', { url });
  await sleep(2500);

  const res = await rpc(ws, 'Runtime.evaluate', {
    expression: readFileSync(scriptFile, 'utf8'),
    awaitPromise: true, returnByValue: true, timeout: 120000,
  });

  if (res.exceptionDetails) {
    console.error('EXCEPTION:', res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    process.exitCode = 1;
  } else {
    for (const line of res.result.value) console.log(line);
    if (res.result.value.some((l) => l.startsWith('FAIL') || l.startsWith('EXCEPTION'))) process.exitCode = 1;
  }
  ws.close();
} finally {
  chrome.kill('SIGKILL');
}
