# Repo Caffe — Versi TSX (QR Menu Cafe)

Website cafe yang dibuka pelanggan dengan scan QR di meja: lihat menu,
pesan dari meja, bayar di kasir. Ini versi **TypeScript/TSX**-nya
(React 19 + Tailwind CSS 4 di client, server actions + Drizzle ORM +
SQLite di server), **mobile-first** karena QR meja dibuka dari HP
pelanggan, dengan tampilan **cold white fancy** (putih dingin, noir,
graphite, aksen silver tipis — tanpa nada warm/cream).

Repo Caffe adalah cafe buat masyarakat umum: tempat rasa dan cerita
disimpan dan dibagi.

## Fitur

- **Menu dari QR meja** — nomor meja terbaca dari QR (`?meja=`), bisa
  juga dipilih manual di aplikasi buat simulasi scan.
- **Kategori, pencarian, varian** (panas/dingin, level gula/pedas,
  add-on seperti extra shot / oat milk) dan catatan per item.
- **Racik kopimu** — builder interaktif: pilih biji, susu, suhu, gula,
  shot; visual gelas dan harga di tiket berubah langsung.
- **Keranjang & checkout** — harga dihitung ulang di server dari menu,
  pesanan masuk ke kasir lengkap dengan nomor meja.
- **Status pesanan** — pelanggan memantau status pesanannya
  (baru → diproses → siap → selesai) tanpa reload.
- **Aksi cepat** — panggil pelayan, minta bill, info Wi-Fi.
- **Dashboard kasir/admin** — ubah status pesanan, tangani panggilan
  meja, kelola menu/harga/ketersediaan/promo, laporan sederhana, dan
  kartu QR per meja yang bisa dicetak.
- **Scrollytelling** — satu cangkir berjalan mengikuti scroll (biji →
  sangrai → seduh → mejamu) di aliran halaman normal, tanpa pin yang
  menahan scroll; menghormati `prefers-reduced-motion`.

Data menu demo (12 item) di-seed sekali dari `server/src/actions.ts`
kalau database masih kosong; semua barisnya bisa diubah/dihapus dari
panel admin. Tidak ada pesanan/laporan demo yang di-seed — laporan
menghitung dari pesanan yang benar-benar masuk.

## Struktur

```
client/
  index.html          entry HTML
  build.mjs           bundling client (lihat catatan platform di bawah)
  src/
    App.tsx           seluruh UI (menu, racik, keranjang, kasir)
    api.ts            client RPC bertipe ke server actions
    main.tsx          bootstrap React + React Query
    theme.css         token warna cold white + Tailwind
    assets/           foto menu & logo (bytes lokal, bukan URL remote)
server/
  src/
    actions.ts        semua server action (menu, pesanan, kasir, admin)
    schema.ts         skema Drizzle (menu_items, orders, order_items,
                      service_requests, settings)
drizzle/              migrasi SQL SQLite
```

## Install & menjalankan

Butuh [Bun](https://bun.sh) (package manager proyek ini `bun@1.3.10`).

```bash
bun install
bun run typecheck   # tsc client + server
bun run build       # build server actions + bundle client
```

Catatan: `package.json` di repo ini sudah dibersihkan dari path
`file:` lokal mesin pengembangan — dependensi publik memakai versi
registry npm yang sama dengan yang dipakai saat pengembangan, dan
lockfile tidak ikut diekspor (akan dibuat ulang oleh `bun install`).

## Bagian khusus platform Muse (tidak jalan standalone)

Versi ini awalnya dibangun sebagai web artifact di platform **Muse**,
jadi ada lapisan platform yang **tidak tersedia di npm publik** dan
harus diganti kalau mau di-hosting sendiri:

- **`@hatch/space-sdk`** (sengaja tidak dicantumkan di `package.json`
  karena tidak ada di registry publik) dipakai di:
  - `server/src/actions.ts` — `defineAction`, `z`, `Ctx`; runtime
    platform yang menyediakan `ctx.db` (SQLite), `ctx.viewer`
    (termasuk `isOwner` untuk otorisasi panel kasir), dan
    `ctx.invalidateQueries`.
  - `client/src/api.ts` — `createActionClient` (RPC bertipe ke
    actions lewat endpoint `./actions` milik platform).
  - `client/src/main.tsx` — `spaceQueryClient` dan kelas
    `hatch-space-root` untuk safe-area/viewport shell Muse.
  - `client/src/App.tsx` — `SafeAreaTopScrim` dan macro
    `actionFields` dari `@hatch/space-sdk/fields`.
  - `client/build.mjs` — `buildClient()` dari `@hatch/space-sdk/build`
    yang membundel client (Bun.build + plugin Tailwind).
  - `client/index.html` — root `data-generated-space-root` milik shell.
- **Database & migrasi** — file SQLite (`app.db`) dan runner migrasinya
  dikelola platform; yang ikut di repo hanya skema Drizzle dan SQL
  migrasinya di `drizzle/`.
- **QR meja** — di dalam shell Muse alamat halaman adalah URL gateway
  internal, jadi kartu QR meng-encode kode meja (`MEJA-07`), bukan URL
  publik. Di hosting sendiri, arahkan QR ke URL publik + `?meja=07`.

Untuk menjalankan standalone, ganti lapisan SDK itu dengan stack
sendiri, misalnya: server HTTP (Hono/Express) yang mengekspos fungsi
di `actions.ts` sebagai endpoint, koneksi Drizzle + SQLite (atau
Postgres) sendiri, autentikasi pemilik untuk panel kasir, `api.ts`
diganti client `fetch` biasa, dan bundling client pakai Vite/Bun
langsung. Logika bisnisnya (harga dihitung server, token akses
pesanan per pelanggan, status pesanan) tidak bergantung platform dan
bisa dipakai apa adanya.
