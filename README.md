# Repo Caffe — Menu QR Meja (TSX, standalone di Vercel)

Website cafe yang dibuka pelanggan dengan scan QR di meja: lihat menu,
pesan dari meja, bayar di kasir. **Mobile-first** karena QR meja dibuka
dari HP pelanggan, dengan tampilan **cold white fancy** (putih dingin,
noir, graphite, aksen silver tipis — tanpa nada warm/cream).

Repo Caffe adalah cafe buat masyarakat umum: tempat rasa dan cerita
disimpan dan dibagi.

**Live demo:** https://repo-caffe.vercel.app — buka dengan nomor meja
seperti pelanggan yang scan QR: https://repo-caffe.vercel.app/?meja=07

## Fitur

- **Menu dari QR meja** — nomor meja terbaca dari URL (`?meja=07`),
  bisa juga dipilih manual di aplikasi buat simulasi scan.
- **Kategori, pencarian, varian** (panas/dingin, level gula/pedas,
  add-on seperti extra shot / oat milk) dan catatan per item.
- **Racik kopimu** — builder interaktif: pilih biji, susu, suhu, gula,
  shot; visual gelas dan harga di tiket berubah langsung.
- **Keranjang & checkout** — harga dihitung ulang dari data menu
  (bukan dari angka kiriman UI), pesanan masuk ke panel kasir lengkap
  dengan nomor meja dan kode pesanan.
- **Status pesanan** — pelanggan memantau status pesanannya
  (baru → diproses → siap → selesai).
- **Aksi cepat** — panggil pelayan, minta bill, info Wi-Fi.
- **Dashboard kasir/admin** — ubah status pesanan, tangani panggilan
  meja, kelola menu/harga/ketersediaan/promo, laporan sederhana, dan
  kartu QR per meja yang bisa dicetak (QR mengarah ke URL publik +
  `?meja=`).
- **Scrollytelling** — satu cangkir berjalan mengikuti scroll (biji →
  sangrai → seduh → mejamu) di aliran halaman normal, tanpa pin yang
  menahan scroll; menghormati `prefers-reduced-motion`.

## Menjalankan & deploy

Butuh Node.js 18+ dan npm.

```bash
npm install
npm run dev        # pengembangan lokal (Vite)
npm run build      # build produksi ke dist/
npm run preview    # pratinjau hasil build
npm run typecheck  # tsc client
```

Deploy ke **Vercel**: import repo ini, framework terdeteksi sebagai
Vite (`vercel.json` sudah mengatur build command, output `dist/`, dan
rewrite SPA). Setiap push ke `main` otomatis deploy ulang.

## Data: demo per-browser (localStorage)

Versi standalone ini **tidak punya server**. Lapisan datanya ada di
`client/src/api.ts`: action yang sama persis dengan versi server
(`getMenu`, `placeOrder`, `adminState`, dst.), seed menu demo 12 item
yang sama, dan logika hitung ulang harga yang sama — tapi disimpan di
**localStorage browser**, bukan database.

Artinya buat demo hosting:

- Semua fitur jalan end-to-end di satu perangkat/browser: pesan,
  status, kasir, edit menu, pengaturan.
- Data **tidak terbagi antar-perangkat**: pesanan dari HP pelanggan
  tidak muncul di perangkat kasir lain, dan panel kasir terbuka tanpa
  login pemilik.
- Menghapus data situs / ganti browser = mulai lagi dari seed demo.

Buat pemakaian cafe beneran, ganti isi `client/src/api.ts` dengan
panggilan `fetch` ke backend sendiri — UI tidak perlu diubah.

## Struktur

```
client/
  index.html          entry HTML (judul Repo Caffe)
  src/
    App.tsx           seluruh UI (menu, racik, keranjang, kasir)
    api.ts            lapisan data lokal (localStorage, seed demo)
    main.tsx          bootstrap React + React Query
    theme.css         token warna cold white + Tailwind CSS 4
    assets/           foto menu & logo (bytes lokal, bukan URL remote)
vite.config.ts        Vite: root client/, output dist/
vercel.json           konfigurasi deploy Vercel + rewrite SPA
server/               REFERENSI backend asli (lihat di bawah)
drizzle/              migrasi SQL SQLite (referensi)
```

## Asal-usul & folder server (referensi)

Versi ini awalnya dibangun sebagai web artifact di platform **Muse**,
dengan server actions + Drizzle ORM + SQLite. SDK platformnya
(`@hatch/space-sdk`) tidak tersedia di npm publik, jadi buat hosting
sendiri lapisan itu diganti implementasi lokal di atas, tanpa mengubah
desain/UI.

Folder `server/` dan `drizzle/` dipertahankan sebagai **referensi
backend beneran**: `server/src/actions.ts` berisi logika bisnis asli
(harga dihitung di server, token akses pesanan per pelanggan, panel
kasir khusus pemilik terverifikasi) dan `server/src/schema.ts` skema
tabelnya. Keduanya **tidak ikut build Vercel**. Kalau nanti mau
multi-perangkat, host fungsi-fungsi itu di server HTTP sendiri
(Hono/Express + Drizzle + SQLite/Postgres + autentikasi pemilik), lalu
arahkan `client/src/api.ts` ke sana.
