# Templat 2 — Memorandum of Understanding (MoU) Proyek Kelas

## 1. Judul Proyek & Pihak yang Bekerja Sama
- **Judul Proyek:** **BengkelStock PRO** — Aplikasi Web Pengelolaan Stok, Transaksi, dan Laporan Gudang Suku Cadang Bengkel
- **Mata Kuliah:** Pemrograman Sisi Klien (UAS — Pertemuan 12–14)
- **Pihak Pertama (Klien / Pemesan):**  
  - Nama: `[Nama Mahasiswa Klien]`  
  - NIM: `[NIM Mahasiswa Klien]`
- **Pihak Kedua (Pengembang):**  
  - Nama: `[Nama Mahasiswa Pengembang]`  
  - NIM: `[NIM Mahasiswa Pengembang]`
- **Dosen Pengampu:** Zudha Pratama, M.Kom.

---

## 2. Tujuan & Lingkup Pekerjaan
MoU ini menyepakati pengembangan aplikasi web sisi klien (*Single Page Application*) untuk pengelolaan inventaris suku cadang bengkel menggunakan **React, Vite, Tailwind CSS, React Router DOM, Axios, dan TanStack Query**, didukung REST API berbasis **Bun** dan database relasional **SQLite (`server/bengkel_stock.sqlite`)**.

### Lingkup 3 Modul Utama
1. **Modul 1 — Autentikasi, Role, & Data Master:**
   - Login, logout, Context autentikasi, dan pemisahan 2 role (`admin` untuk CRUD penuh dan `viewer` untuk *read-only*).
   - Pembatasan menu/tombol serta blokir akses URL langsung melalui `ProtectedRoute`.
   - CRUD Data Master (`spareParts` sebagai entitas utama, dilengkapi `categories`, `locations`, dan `suppliers`) menggunakan Axios, `useQuery`, `useMutation`, invalidasi query, konfirmasi hapus, toast notifikasi, serta tampilan status `loading`, `kosong`, dan `gagal`.
2. **Modul 2 — Transaksi & Aturan Bisnis:**
   - Pencatatan Barang Masuk (`/transactions/incoming`) dan Barang Keluar (`/transactions/outgoing`) yang mengambil data lintas master (*spare parts*, *suppliers*, *locations*).
   - Validasi aturan bisnis: penolakan pengeluaran jika melebihi stok fisik tersedia (`400 Bad Request` + pesan error UI), serta penolakan mutasi oleh `viewer` (`403 Forbidden`).
   - Detail transaksi berelasi (`TransactionDetailModal`) dengan hasil hitung otomatis (`totalAmount = quantity × unitPrice` dan `stockBefore → stockAfter`).
3. **Modul 3 — Tabel Dinamis & Laporan:**
   - Halaman Laporan (`/management/reports`) dengan ringkasan angka, minimal 1 *chart* Recharts berjudul & bersatuan jelas yang merangkum data transaksi API yang sama, serta tabel dinamis.
   - Fitur tabel dinamis pada Katalog & Laporan: pencarian, pengurutan `ASC`/`DESC`, pagination (minimal 2 halaman), sinkronisasi penuh parameter URL (`?q=`, `?category=`, `?status=`/`?type=`, `?sort=`, `?order=`, `?page=`), dan otomatis kembali ke halaman 1 saat pencarian/pengurutan berubah.

---

## 3. Jadwal & Komunikasi (Pertemuan 12–14)
| Pertemuan | Agenda & Target Pencapaian | Bukti Artefak | Kanal Komunikasi |
| :---: | :--- | :--- | :--- |
| **Pertemuan 12** | Penulisan Uraian Pesanan, kesepakatan lingkup Data Master/Transaksi/Laporan, dan penandatanganan MoU. | `docs/TEMPLAT_1_URAIAN_PESANAN.md`, `docs/TEMPLAT_2_MOU_PROYEK_KELAS.md` | Diskusi kelas / Chat |
| **Pertemuan 13** | Demo progres Data Master berbasis API (Axios + TanStack Query), autentikasi 2 role, dan alur transaksi utama. | Server API Bun, CRUD Master, Transaksi Masuk/Keluar, umpan balik klien | Demo langsung / GitHub |
| **Pertemuan 14** | Penyelesaian Tabel Dinamis tersinkron URL, halaman Laporan + Chart, penyusunan `README.md`, dan uji penerimaan akhir sesuai MoU. | Repositori proyek, `README.md`, hasil tabel uji penerimaan | Presentasi / Demo UAS |

---

## 4. Tautan Repositori & Panduan Menjalankan
- **Tautan Repositori:** `[Isi URL Repositori GitHub Anda]`
- **Panduan Menjalankan & Akun Demo:** Lihat [README.md](../README.md) (perintah `bun install`, `bun run dev:all`, atau `bun run api` + `bun run dev`).

---

## 5. Tabel Kriteria Penerimaan (Uji Penerimaan Klien)
Klien menguji setiap skenario di bawah ini pada hari demo dan mencatat hasilnya (`Lulus` / `Perlu Revisi`) beserta bukti:

| No | Skenario Uji | Langkah Pengujian | Hasil yang Diharapkan | Status (`Lulus` / `Perlu Revisi`) | Catatan / Bukti Uji |
| :---: | :--- | :--- | :--- | :---: | :--- |
| 1 | **Login & Proteksi Role (`viewer`)** | Login dengan akun `viewer@bengkelstock.com` (`viewer123`), cek menu sidebar/topbar, lalu ketik paksa `/inventory/parts/add` dan `/transactions/outgoing` di address bar. | Menu transaksi/pengaturan dan tombol CRUD tersembunyi; akses URL langsung ditolak oleh `ProtectedRoute`. | `[ ] Lulus` / `[ ] Revisi` | |
| 2 | **Login Admin & Logout** | Logout lalu login dengan `admin@bengkelstock.com` (`bengkel123`). | Masuk ke Dashboard, seluruh menu dan tombol CRUD tampil aktif. | `[ ] Lulus` / `[ ] Revisi` | |
| 3 | **Data Master CRUD (API + TanStack Query)** | Di `/inventory/parts`, tambah 1 spare part, ubah harganya, lalu hapus 1 item dengan dialog konfirmasi. Cek juga saat API dimatikan. | Data tersimpan via Axios + `useMutation`, daftar ter-refresh otomatis (*invalidateQueries*), toast muncul, serta ada status `loading`, `kosong`, dan `gagal`. | `[ ] Lulus` / `[ ] Revisi` | |
| 4 | **Transaksi Berhasil & Hitung Otomatis** | Catat Barang Keluar di `/transactions/outgoing` pada item yang baru dikelola dengan qty valid (mis. `2`). Buka **Detail** transaksi. | Stok spare part berkurang otomatis; total nilai (`Qty × Harga`) & `stockBefore → stockAfter` tampil benar di detail berelasi. | `[ ] Lulus` / `[ ] Revisi` | |
| 5 | **Transaksi Ditolak (Aturan Bisnis)** | Di `/transactions/outgoing`, input jumlah melebihi stok (mis. `999`) lalu submit. | Sistem menolak transaksi dengan pesan error yang jelas baik di UI maupun API (`400`), stok tidak berubah. | `[ ] Lulus` / `[ ] Revisi` | |
| 6 | **Sinkronisasi Laporan & Chart** | Buka `/management/reports` setelah transaksi nomor 4 dicatat. | Angka ringkasan, **Chart Bar**, dan tabel mutasi langsung mencerminkan transaksi baru dari API yang sama. | `[ ] Lulus` / `[ ] Revisi` | |
| 7 | **Tabel Dinamis & Reload URL** | Di `/inventory/parts` atau `/management/reports`, pindah ke halaman 2, ubah sort `ASC`/`DESC`, ketik kata kunci pencarian, lalu tekan `F5` (Reload). | Saat cari/sort berubah, halaman kembali ke `page=1`; seluruh kondisi (`?q=`, `?sort=`, `?order=`, `?page=`) bertahan setelah reload URL. | `[ ] Lulus` / `[ ] Revisi` | |

---

## 6. Persetujuan Kedua Pihak
Dengan ditandatanganinya/disetujuinya dokumen MoU ini, Klien dan Pengembang menyepakati lingkup pekerjaan, jadwal, dan kriteria penerimaan di atas.

| Pihak Pertama (Klien / Pemesan) | Pihak Kedua (Pengembang) |
| :---: | :---: |
| <br><br> *(Tanda Tangan / Persetujuan)* | <br><br> *(Tanda Tangan / Persetujuan)* |
| **Nama:** `[Nama Mahasiswa Klien]`<br>**NIM:** `[NIM Mahasiswa Klien]`<br>**Tanggal:** `29 Desember 2026` | **Nama:** `[Nama Mahasiswa Pengembang]`<br>**NIM:** `[NIM Mahasiswa Pengembang]`<br>**Tanggal:** `29 Desember 2026` |
