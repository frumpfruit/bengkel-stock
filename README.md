# BengkelStock PRO — Sistem Manajemen Stok & Gudang Spare Part Bengkel

Aplikasi web manajemen inventaris suku cadang, transaksi barang masuk/keluar, dan pelaporan keuangan pergudangan bengkel otomotif berbasis **React, Vite, Tailwind CSS, React Router DOM, Axios, TanStack Query, dan Bun API**.

---

## Akun Demo (2 Hak Akses)

Aplikasi menyediakan halaman `/login` dengan validasi API (`/api/auth/login`) serta tombol login cepat 1-klik untuk masing-masing peran:

| Role | Email | Password | Hak Akses |
| :--- | :--- | :--- | :--- |
| **Admin** (`admin`) | `admin@bengkelstock.com` | `bengkel123` | Akses penuh CRUD Data Master, Barang Masuk, Barang Keluar, Pengaturan, dan Reset Data |
| **Viewer** (`viewer`) | `viewer@bengkelstock.com` | `viewer123` | Hanya baca (*Read-Only*): Dashboard, Katalog & Detail Spare Part, Kategori, Lokasi, Supplier, dan Laporan. Menu mutasi & URL admin diblokir (`403` / `ProtectedRoute`). |

---

## Perintah Bun untuk Menjalankan Aplikasi & API

Pastikan [Bun](https://bun.sh/) sudah terpasang di sistem Anda.

### 1. Instalasi Dependensi
```bash
bun install
```

### 2. Menjalankan Aplikasi & API Sekaligus (1 Terminal)
```bash
bun run dev:all
```
Perintah di atas menjalankan:
- **Backend REST API (Bun):** `http://localhost:3001`
- **Frontend Vite Dev Server:** `http://localhost:4321` (otomatis mem-proxy `/api` ke `http://localhost:3001`)

### 3. Menjalankan API dan Frontend Secara Terpisah (2 Terminal)
- **Terminal 1 — Jalankan Server API:**
  ```bash
  bun run api
  ```
- **Terminal 2 — Jalankan Frontend Vite:**
  ```bash
  bun run dev
  ```

### 4. Build Produksi & Menjalankan dengan PM2 di VPS
```bash
bun run build
```

Untuk menjalankan di VPS menggunakan **PM2** ([ecosystem.config.cjs](ecosystem.config.cjs)):
```bash
# Opsi A (Frontend port 4321 + API SQLite port 3001):
pm2 start ecosystem.config.cjs

# Opsi B (Mode produksi 1 port: build dist/ + layani via Bun di port 3001):
bun run build
PORT=3001 pm2 start server/index.js --interpreter bun --name pskl-rasyid
```

---

## Cara Memuat Data Contoh / Simulasi

Data awal simulasi tersimpan di [src/data/initialData.js](src/data/initialData.js) (berisi **14 suku cadang**, **6 kategori**, **6 lokasi rak**, **5 supplier**, dan **14 transaksi awal** agar tabel memiliki minimal 2–3 halaman saat demo).

Saat server API dijalankan, data otomatis disimpan secara persisten di database SQLite (`server/bengkel_stock.sqlite` menggunakan `bun:sqlite`). Untuk memuat ulang ke kondisi awal (*seed*):

1. **Melalui Antarmuka (Role Admin):**
   - Buka menu **Pengaturan** (`/settings`) → bagian **Reset Data Demo** → klik tombol reset dan konfirmasi, **atau**
   - Klik foto profil di pojok kanan atas (**Topbar**) → pilih **Reset Data Demo**.
2. **Melalui Terminal / Hapus File Database SQLite:**
   - Hentikan server API (`Ctrl + C`), hapus file `server/bengkel_stock.sqlite*`, lalu jalankan kembali `bun run api`.
3. **Melalui Endpoint API (Role Admin):**
   - Kirim `POST http://localhost:3001/api/system/reset` dengan header `Authorization: Bearer <token_admin>`.

---

## Ringkasan Arsitektur & Fitur Utama

### 1. Stack Teknologi
- **Runtime & Package Manager:** Bun
- **Build Tool & Dev Proxy:** Vite 8
- **Frontend:** React 19, Tailwind CSS 3.4, React Router DOM 7
- **Data Layer & Caching:** Axios (`src/api/client.js`, `src/api/stockApi.js`) + TanStack Query v5 (`useQuery`, `useMutation`, invalidasi query via `queryClient.invalidateQueries`)
- **Visualisasi & Animasi:** Recharts, Lucide React, GSAP
- **Backend & Database:** Bun HTTP Server (`server/index.js`) + **SQLite (`bun:sqlite`, file `server/bengkel_stock.sqlite`)** dengan tabel relasional (`users`, `categories`, `locations`, `suppliers`, `spare_parts`, `transactions`, `movement_chart`, `settings`), transaksi ACID, dan proteksi role `401`/`403` pada endpoint tulis (`POST`, `PUT`, `PATCH`, `DELETE`).

### 2. Struktur Atomic Design (`src/components/`)
- **`atoms/`**: `Button`, `Input`, `Select`, `Badge`, `Card`, `IconButton`, `CircularProgress`, `ProgressBar`, `Skeleton`, `Avatar`
- **`molecules/`**: `FormField`, `SearchBar`, `StatCard`, `TableActions`, `Breadcrumb`, `ConfirmDialog`, `EmptyState`, `ApiErrorState`
- **`organisms/`**: `DataTable` (dengan pagination & skeleton), `Modal`, `Sidebar`, `Topbar`, `StockMovementChart`, `StockStatusGauge`, `WarehouseActivityCard`, `LowStockAlertCard`, `TransactionDetailModal`
- **`templates/`**: `DashboardLayout`, `PageHeader`, `FilterToolbar` (search, filter, sort + toggle `ASC`/`DESC`)
- **`auth/` & `common/`**: `ProtectedRoute`, `ErrorBoundary`

### 3. Alur Lintas Modul & Uji Demo
1. **Autentikasi & Pembatasan Role:**
   - Login sebagai `viewer`, verifikasi menu *Barang Masuk*, *Barang Keluar*, *Pengaturan*, serta tombol CRUD tidak muncul.
   - Akses paksa URL `/inventory/parts/add` atau `/transactions/outgoing` → ditolak oleh `ProtectedRoute` (dan endpoint API menolak mutasi `viewer` dengan status `403`).
2. **Data Master (`useQuery`, `useMutation`, Invalidasi Query):**
   - Kelola data di `/inventory/parts` (tambah, ubah, quick adjust, hapus dengan dialog konfirmasi, toast feedback, loading skeleton, empty state, dan error state saat API mati).
3. **Transaksi & Aturan Bisnis:**
   - Catat transaksi di `/transactions/incoming` atau `/transactions/outgoing` (mengambil data dari endpoint spare parts, suppliers, dan locations).
   - **Kasus Penolakan:** Coba keluarkan jumlah melebihi stok fisik di `/transactions/outgoing` (mis. input `999`) → ditolak oleh validasi UI dan API (`400`).
   - Klik ikon mata (**Detail**) pada riwayat transaksi untuk melihat detail relasi master dan hasil hitung otomatis (`Qty × Harga Satuan = Total Nilai` serta perubahan stok `stockBefore → stockAfter`).
4. **Tabel Dinamis & Laporan (`/management/reports`):**
   - Lihat angka ringkasan, **Chart Bar Recharts** (*Barang Masuk vs Barang Keluar per Tanggal*), dan tabel mutasi transaksi yang berasal dari cakupan data API yang sama.
   - Uji pencarian (`?q=`), filter (`?category=`, `?type=`), pengurutan `ASC`/`DESC` (`?sort=&order=`), dan **pagination** (`?page=`), lalu reload browser (`F5`) untuk membuktikan sinkronisasi parameter URL.

---

## Dokumen Pendukung UAS
- [Uraian Pesanan Aplikasi (Templat 1)](docs/TEMPLAT_1_URAIAN_PESANAN.md)
- [MoU Proyek Kelas (Templat 2)](docs/TEMPLAT_2_MOU_PROYEK_KELAS.md)
