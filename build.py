#!/usr/bin/env python3
"""Susun halaman: shell login + Tailwind inline + payload terenkripsi.

Nggak butuh plaintext-nya sama sekali — yang dipasang cuma ciphertext,
jadi build ini aman dijalanin di GitHub Actions.

  python3 build.py
  → dist/index.html     halaman standalone
  → dist/artifact.html  sama, tanpa wrapper <html>/<head>/<body>
"""
import json
import os
import pathlib

root = pathlib.Path(__file__).parent
shell = (root / "src/shell.html").read_text(encoding="utf-8")
tw = (root / "tw.js").read_text(encoding="utf-8").replace("</script", "<\\/script")

enc = root / "payload.enc"
if enc.exists():
    payload = enc.read_text(encoding="utf-8").strip()
    json.loads(payload)  # gagal cepat kalau formatnya rusak
    note = f"payload.enc {len(payload):,} byte"
else:
    payload = ""
    note = "PERINGATAN: payload.enc belum ada — jalanin `node setpass.mjs`"

body = shell.replace('<script src="__TAILWIND__"></script>', "<script>" + tw + "</script>")
body = body.replace("__PAYLOAD__", payload)

dist = root / "dist"
dist.mkdir(exist_ok=True)
(dist / "artifact.html").write_text(body, encoding="utf-8")
(dist / "index.html").write_text(
    '<!doctype html>\n<html lang="id">\n<head>\n<meta charset="utf-8">\n' + body + "\n</html>\n",
    encoding="utf-8",
)

print(f"dist/index.html    {os.path.getsize(dist / 'index.html'):,} bytes")
print(f"dist/artifact.html {os.path.getsize(dist / 'artifact.html'):,} bytes")
print(note)
