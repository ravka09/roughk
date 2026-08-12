# RoughK

Kokpit harian pribadi buat program latihan 11 minggu — jadwal, alarm, checklist, dan tracking, dalam satu halaman yang jalan offline.

**Isinya terenkripsi.** Repo ini publik, tapi yang ada di dalamnya cuma ciphertext. Tanpa password, nggak ada yang bisa dibaca — di halaman, di repo, maupun di history.

## Keamanan

Login yang di-hardcode di halaman statis itu nol gunanya: seluruh isi halaman udah sampai di browser sebelum form-nya muncul, tinggal View Source. Jadi yang dikunci di sini bukan tampilannya, tapi datanya.

- Seluruh aplikasi — markup, script, dan semua isinya — dienkripsi **AES-256-GCM**
- Kunci diturunkan dari password lewat **PBKDF2-HMAC-SHA256, 600.000 iterasi**, salt acak 16 byte
- Yang ke-commit dan yang disajikan Pages cuma `payload.enc`: salt, IV, ciphertext
- Password salah = tag autentikasi GCM gagal = nggak ada apa pun buat dibaca. Bukan konten yang disembunyikan, tapi data acak
- Plaintext (`src/payload.html`) di-gitignore dan cuma ada di mesin pemiliknya

Biaya sekali buka: ~95 ms derive kunci, ~20 ms dekripsi 100 KB.

Yang **nggak** dilindungi, biar jelas: state harian tersimpan plaintext di `localStorage` perangkat, dan opsi "Ingat di perangkat ini" nyimpen kunci di situ juga — siapa pun yang pegang perangkat dalam keadaan kebuka bisa masuk. Buat itu ada tombol **Kunci sekarang** (🔒 di header, atau di sheet "Lainnya"). Kekuatan seluruh sistem = kekuatan passwordnya.

## Build

```bash
node setpass.mjs      # set/ganti password → tulis payload.enc, lalu build
python3 build.py      # susun shell + Tailwind + payload.enc → dist/
node unlock.mjs       # balikin payload.enc → src/payload.html (clone baru / ganti laptop)
```

| File | Rahasia? | Isinya |
|---|---|---|
| `src/shell.html` | publik | Layar kunci, Tailwind config, CSS dasar, logika dekripsi |
| `src/payload.html` | **lokal doang** | Seluruh aplikasi. Gitignored, nggak pernah ke-push |
| `payload.enc` | publik | Ciphertext dari `src/payload.html` |
| `tw.js` | publik | Tailwind Play CDN, di-vendor biar jalan offline |
| `tools/cdp-test.mjs` | publik | Driver tes lewat DevTools Protocol |

`build.py` nggak pernah nyentuh plaintext, jadi aman dijalanin di GitHub Actions — deploy ke Pages otomatis tiap push ke `main`.

`payload.enc` sekalian jadi **backup terenkripsi** dari seluruh source: selama passwordnya inget, `node unlock.mjs` ngebalikin semuanya. Nggak ada reset, dan nggak ada yang bisa ngebalikin buat lo.

## Teknis

Satu file HTML, tanpa dependency runtime dan tanpa server. Vanilla JS, state di `localStorage`, Tailwind di-inline waktu build biar halamannya benar-benar mandiri.

Layar kecil dapet layout sendiri: bottom nav lima slot, tap baris buat nandain selesai, bottom sheet buat opsi, geser kiri/kanan buat pindah tab, tabel lebar berubah jadi kartu, target tap ≥44 px, dan input 16 px biar iOS nggak nge-zoom sendiri.

Halaman ini `noindex`. Bukan nasihat medis.
