# Templat 1 — Uraian Pesanan Aplikasi

## 1. Identitas Pesanan
| Komponen | Keterangan |
| :--- | :--- |
| **Nama Aplikasi** | **BengkelStock PRO** — Sistem Manajemen Stok & Logistik Suku Cadang Bengkel |
| **Mata Kuliah** | Pemrograman Sisi Klien (Pertemuan 12–14 / UAS) |
| **Klien / Pemesan** | Pemilik & Operasional Bengkel Otomotif (*Diisi nama/NIM mahasiswa klien saat serah terima*) |
| **Pengembang** | Tim Pengembang BengkelStock (*Diisi nama/NIM mahasiswa pengembang*) |
| **Dosen Pengampu** | Zudha Pratama, M.Kom. |

---

## 2. Masalah & Tujuan
### Masalah yang Dihadapi Klien
1. Pencatatan stok suku cadang masih manual sehingga jumlah fisik di rak sering tidak cocok dengan catatan buku.
2. Suku cadang *fast-moving* (seperti oli mesin, kampas rem, dan busi) kerap habis mendadak karena tidak ada sistem pemantauan ambang batas minimum.
3. Mekanik membutuhkan waktu lama untuk mencari lokasi rak penyimpanan barang saat melakukan servis kendaraan.
4. Pengelola bengkel kesulitan merekap riwayat barang masuk/keluar serta melihat ringkasan pergerakan transaksi dan valuasi stok secara cepat.

### Tujuan Aplikasi
1. Menyediakan katalog suku cadang terpusat berbasis web (*Single Page Application*) yang terhubung dengan API.
2. Mengotomatisasi status ketersediaan stok (`Aman`, `Menipis`, `Habis`) berdasarkan batas minimum (`minStock`).
3. Mempercepat pencatatan mutasi **Barang Masuk** (restock supplier) dan **Barang Keluar** (pemakaian servis) beserta validasi stok dan perhitungan nilai otomatis.
4. Menyajikan halaman **Laporan** berisi ringkasan angka, visualisasi grafik (*chart*), serta tabel dinamis yang dapat dicari, diurutkan (`ASC`/`DESC`), dan dipaginasi.

---

## 3. Pengguna & Hak Akses
Aplikasi membagi pengguna menjadi **2 role berbeda**:

| Role | Akun Demo | Hak Akses Menu & Fitur | Pembatasan Akses |
| :--- | :--- | :--- | :--- |
| **Admin** (`admin`)<br>Kepala Gudang & Logistik | `admin@bengkelstock.com`<br>`bengkel123` | Akses penuh CRUD pada Data Master (Spare Part, Kategori, Lokasi, Supplier), Transaksi Masuk/Keluar, Laporan, dan Pengaturan Sistem/Reset Data. | Tidak ada pembatasan; token `admin` diizinkan melakukan `POST`, `PUT`, `DELETE` pada API. |
| **Viewer** (`viewer`)<br>Mekanik Servis / Tamu | `viewer@bengkelstock.com`<br>`viewer123` | Hanya membaca (*Read-Only*): melihat Dashboard, Katalog & Detail Spare Part, Kategori, Lokasi, Supplier, dan Laporan. | Menu *Barang Masuk*, *Barang Keluar*, *Pengaturan*, dan tombol CRUD disembunyikan. Akses langsung URL (`/inventory/parts/add`, `/:id/edit`, `/transactions/*`, `/settings`) ditolak oleh `ProtectedRoute`, dan API menolak permintaan tulis dengan `403 Forbidden`. |

---

## 4. Alur Utama (End-to-End)
1. **Autentikasi:** Pengguna membuka aplikasi, diarahkan ke `/login`, lalu masuk sebagai **Admin** atau **Viewer**.
2. **Pengelolaan Data Master:** Admin mengelola daftar suku cadang di `/inventory/parts` (tambah di `/inventory/parts/add`, lihat detail di `/inventory/parts/:id`, ubah di `/inventory/parts/:id/edit`, penyesuaian stok cepat, dan hapus dengan dialog konfirmasi).
3. **Pencatatan Transaksi:** Admin mencatat transaksi **Barang Masuk** (`/transactions/incoming`) atau **Barang Keluar** (`/transactions/outgoing`) yang mengambil data suku cadang, lokasi rak, dan supplier dari API. Stok fisik otomatis bertambah atau berkurang setelah transaksi tersimpan.
4. **Verifikasi di Laporan:** Pengguna membuka `/management/reports` untuk mencocokkan penambahan/pengurangan stok pada angka ringkasan, grafik **Barang Masuk vs Keluar per Tanggal**, dan tabel riwayat transaksi (lengkap dengan pencarian, filter, urut `ASC`/`DESC`, pagination, dan detail relasi).

---

## 5. Rancangan Data Master, Transaksi & Contoh Aksi Ditolak
### Data Master Utama: `spareParts` (dan Master Pendukung: `categories`, `locations`, `suppliers`)
- **Atribut `spareParts`:** `id`, `code` (SKU), `name`, `category`, `stock`, `minStock`, `unit`, `purchasePrice`, `sellPrice`, `locationId`, `supplierId`, `description`, `status` (terhitung otomatis: `Habis`, `Menipis`, `Aman`).
- **Jumlah Data Awal:** 14 data suku cadang (cukup untuk 3 halaman pada pagination 6 baris/halaman).

### Data Transaksi: `transactions` (Barang Masuk `IN` & Barang Keluar `OUT`)
- **Atribut:** `id`, `type` (`IN`/`OUT`), `sparePartId`, `sparePartName`, `category`, `quantity`, `unitPrice`, `totalAmount` (hitung otomatis `quantity × unitPrice`), `stockBefore`, `stockAfter`, `date`, `time`, `referenceNo`, `supplierName` / `customerVehicle`, `notes`, `handledBy`.
- **Jumlah Data Awal:** 14 data transaksi (cukup untuk 3 halaman pada pagination 6 baris/halaman).

### Contoh Aturan Bisnis & Aksi Ditolak (Wajib Uji saat Demo)
1. **Stok Tidak Mencukupi (Barang Keluar):**
   - Jika pengguna meminta jumlah keluar **melebihi stok fisik yang tersedia** (misal stok tersisa `14` unit lalu diinput `999` unit), sistem **menolak transaksi** baik di validasi frontend maupun di endpoint `POST /api/transactions/outgoing` (`400 Bad Request`) dengan pesan penolakan yang jelas.
2. **Input Tidak Valid / Kosong:**
   - Jumlah barang `<= 0` atau field wajib (`Nopol / Keperluan Servis`, `Kode SKU`, `Nama Spare Part`) kosong akan ditolak dan tidak dikirim ke penyimpanan.
3. **Pembatasan Hak Akses API (`viewer`):**
   - Jika akun `viewer` mencoba mengirim permintaan tulis (`POST`/`PUT`/`DELETE`) ke API, server menolak dengan status `403 Forbidden`.

---

## 6. Kebutuhan Laporan
- Halaman `/management/reports` merangkum data transaksi langsung dari API (`GET /api/transactions`) dengan cakupan filter yang sama antara kartu ringkasan, grafik, dan tabel:
  1. **Ringkasan Angka:** Total Transaksi (Masuk vs Keluar), Total Volume Barang Masuk (Unit & Rp), Total Volume Barang Keluar (Unit & Rp), dan Valuasi Aset Gudang.
  2. **Visualisasi Chart:** *BarChart* (*Grafik Arus Transaksi Barang Masuk vs Keluar per Tanggal*) dengan judul jelas, label sumbu (*Tanggal Transaksi* & *Jumlah (Unit)*), legenda, dan tooltip rincian unit serta rupiah.
  3. **Tabel Dinamis Pendukung:** Pencarian (`?q=`), filter kategori (`?category=`), filter tipe (`?type=`), pengurutan field + `ASC`/`DESC` (`?sort=&order=`), pagination (`?page=`), serta ekspor CSV dan tampilan cetak (*Print View*).

---

## 7. Prioritas Pengerjaan
| Prioritas | Modul / Fitur | Target Pertemuan | Status |
| :---: | :--- | :---: | :---: |
| **P1 (Wajib)** | Rancangan UI Atomic Design, Autentikasi 2 Role (`admin`/`viewer`), `ProtectedRoute` | Pertemuan 12–13 | Selesai |
| **P1 (Wajib)** | API Lokal (Bun) + Axios + TanStack Query (`useQuery`, `useMutation`, invalidasi) pada Data Master | Pertemuan 13 | Selesai |
| **P1 (Wajib)** | Transaksi Masuk/Keluar lintas data master, validasi penolakan stok, detail berelasi & hitung otomatis | Pertemuan 13–14 | Selesai |
| **P1 (Wajib)** | Tabel Dinamis (cari, urut `ASC`/`DESC`, pagination, sync parameter URL, reset ke halaman 1) & Laporan dengan Chart | Pertemuan 14 | Selesai |
| **P2 (Nilai Tambah)** | Dark Mode, Ekspor CSV, Backup/Restore JSON, Quick Stock Adjustment | Pertemuan 14 | Selesai |
