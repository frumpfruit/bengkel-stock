# General Requirements — UAS Pemrograman Sisi Klien (Pertemuan 12–14)

Proyek Web berbasis kontrak **Klien dan Pengembang**. Setiap mahasiswa menjalankan dua peran pada dua proyek berbeda:
- **Klien / Pemesan:** Membuat uraian pesanan, menyetujui lingkup, dan menguji hasil.
- **Pengembang:** Mengerjakan pesanan mahasiswa lain, mengklarifikasi kebutuhan, mengembangkan aplikasi, dan mendemokan hasil.

---

## 1. Pembagian Peran
| Pihak | Tanggung Jawab |
| :--- | :--- |
| **Klien / Pemesan** | Menjelaskan masalah, pengguna, dan kebutuhan. Menyetujui lingkup pesanan, menjawab pertanyaan pengembang, lalu menguji hasil. |
| **Pengembang** | Menerima pesanan mahasiswa lain, mengklarifikasi kebutuhan, menyepakati lingkup, mengembangkan aplikasi, dan mendemokan hasil kepada klien. |
| **Dosen** | Memeriksa kelayakan lingkup dan membagikan pesanan agar setiap mahasiswa mendapat satu pesanan dari orang lain. |

---

## 2. Tahap & Artefak per Pertemuan
| Pertemuan | Kegiatan | Bukti Hasil |
| :---: | :--- | :--- |
| **12** | Menulis uraian pesanan, pembagian pesanan oleh dosen, pembahasan data master/transaksi/laporan/kriteria penerimaan, dan persetujuan MoU. | Uraian pesanan, MoU, sketsa layar, rancangan data |
| **13** | Demo progres alur utama, umpan balik klien, dan draf laporan. | Data master, alur transaksi, draf laporan, catatan umpan balik |
| **14** | Penyelesaian tabel dinamis & laporan dengan chart, serta uji penerimaan klien sesuai MoU. | Repositori, bukti demo, hasil uji penerimaan klien |

---

## 3. Stack & Prasyarat Teknis Wajib
- **Runtime & Build:** Bun, Vite
- **Frontend:** React, Tailwind CSS, React Router
- **Data Layer:** Axios, TanStack Query (`useQuery`, `useMutation`, invalidasi query)
- **API:** Backend buatan sendiri atau API simulasi yang mendukung operasi tulis (perubahan data saat pengujian). Jika API mendukung autentikasi, terapkan pemeriksaan hak akses pada endpoint pengubah data.
- **Data Simulasi:** Cukup agar tabel memiliki minimal **2 halaman** saat demo.

---

## 4. Kebutuhan Fungsional Minimum
| Modul / Materi | Kriteria yang Diperiksa saat Demo |
| :--- | :--- |
| **Komponen dan State** | Layout responsif. Komponen reusable (input, tabel, dialog) selaras dengan atomic design. Kelola input dengan state dan teruskan data/aksi via props. |
| **Routing, Autentikasi, dan Role** | Login, logout, protected route, dan minimal **2 hak akses berbeda**. Simpan kondisi login di Context. Buktikan pembatasan melalui menu **dan** saat membuka URL langsung. |
| **Data Master** | CRUD berbasis API untuk minimal **1 entitas acuan**. Gunakan Axios, `useQuery`, `useMutation`, dan invalidasi query. Sediakan konfirmasi hapus, toast, serta status `loading`, `kosong`, dan `gagal`. |
| **Transaksi** | 1 proses utama yang memakai data master. Form mengambil data dari beberapa endpoint dan memeriksa **minimal 1 aturan bisnis** (termasuk kasus penolakan). Tampilkan riwayat/detail dengan relasi dan **1 hasil hitung otomatis** (mis. total atau sisa stok). |
| **Tabel Dinamis** | Cari, urut `ASC`/`DESC`, dan pagination. Sinkronkan kondisi tabel dengan **parameter URL**. Kembalikan ke halaman pertama saat pencarian atau pengurutan berubah. |
| **Laporan** | Halaman Laporan yang merangkum data transaksi dari API dengan cakupan data yang sama. Minimal **1 chart** dengan judul, label, dan satuan jelas, serta ringkasan angka atau tabel pendukung. |

### Alur Lintas Modul (End-to-End)
1. Kelola data di **Data Master**.
2. Gunakan data tersebut saat mencatat **Transaksi** (dengan validasi aturan bisnis & hitung otomatis).
3. Verifikasi perubahan angka ringkasan dan chart pada halaman **Laporan**.

---

## 5. Penyerahan, README & Urutan Demo
### Isi README Wajib
- Akun demo (untuk kedua role)
- Perintah Bun untuk menjalankan aplikasi dan API
- Cara memuat data contoh / simulasi

### Urutan Demo
1. **Kenalkan produk:** Masalah, pengguna, dan ringkasan yang dibutuhkan dari laporan.
2. **Uji akses & alur data:** Login dengan 2 role berbeda, coba URL yang dibatasi, lalu tunjukkan tambah, ubah, hapus, 1 input ditolak, dan detail berelasi.
3. **Demo laporan:** Buka halaman Laporan setelah mencatat transaksi, cocokkan angka ringkasan dan chart dengan riwayat transaksi, lalu uji search, sort, pagination, dan reload URL.
4. **Catat hasil penerimaan:** Klien mencatat tiap skenario (`Lulus` / `Perlu Revisi`) beserta bukti; pengembang menjelaskan bagian kode yang diminta dosen.

---

## 6. Rubrik Penilaian (Total: 100 Poin)
| Kriteria | Indikator Utama | Poin |
| :--- | :--- | :---: |
| **UI dan Arsitektur React** | Responsif, routing jelas, komponen reusable, atomic design, state & props rapi. | 10 |
| **Autentikasi dan Role** | Login/logout, proteksi rute, dan batas 2 hak akses terbukti. | 10 |
| **Data Master, API, dan Umpan Balik** | CRUD master via Axios & React Query, invalidasi, konfirmasi, dan status UI sesuai hasil. | 30 |
| **Transaksi dan Aturan Bisnis** | Form lintas API, memakai data master, aturan bisnis, detail terkait, dan kalkulasi otomatis. | 20 |
| **Laporan (Tabel Dinamis & Chart)** | Cari, urut, pagination, URL tersinkronisasi, dan visualisasi data dengan chart. | 15 |
| **Peran Klien** | Uraian pesanan & kriteria terukur, MoU disetujui, serta hasil uji pesanan sendiri tercatat. | 10 |
| **Demo** | Cara menjalankan jelas dan bukti uji menunjukkan alur berhasil serta gagal. | 5 |
| **Total** | | **100** |

---

## 7. Checklist Pra-Demo (Templat Wajib)
- [ ] **Templat 1 — Uraian Pesanan Aplikasi** (identitas, masalah & tujuan, pengguna & akses, alur utama, data master & transaksi + 1 contoh aksi ditolak, laporan, prioritas)
- [ ] **Templat 2 — MoU Proyek Kelas** (judul & pihak, tujuan & lingkup, 3 modul, jadwal & komunikasi, tautan repo/README, tabel kriteria penerimaan, tanda tangan/persetujuan kedua pihak)