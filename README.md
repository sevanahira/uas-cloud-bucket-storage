# EduBucket — Simulasi Bucket Storage Institusi Pendidikan (Supabase)

Aplikasi web manajemen dokumen institusi pendidikan berbasis **Public Bucket Storage** yang terhubung langsung ke **Supabase Storage** (`@supabase/supabase-js`).

## Fitur Utama

1. **Integrasi Langsung Supabase Storage**
   - Seluruh operasi (daftar bucket, buat bucket, hapus bucket, buat folder, unggah file, hitung ukuran & jumlah item, pencarian dokumen, preview, dan unduh) berjalan langsung ke layanan Supabase Storage tanpa data dummy di memori.
   - Mendukung konfigurasi `VITE_SUPABASE_URL` dan fallback `VITE_SUPABASE_ANON_KEY` default (`sb_publishable_5Iy1QG7gEbvZLEhb4fKwYg_4AA-OcWX`), serta panel konfigurasi runtime di dalam aplikasi.

2. **5 Bucket Awal Standar Institusi + Bucket Kustom**
   - `bucket-akademik` — Penyimpanan data mahasiswa (`Data_Mahasiswa`, `Data Nilai`, `Kartu_Rencana_Studi`, `Transkrip_Nilai`)
   - `bucket-dosen` — Penyimpanan data dosen (`Data Dosen`, `RPS`, `Materi_Pengajaran`)
   - `bucket-materi` — Penyimpanan materi perkuliahan (`Slide_Kuliah`, `Modul_Praktikum`, `Referensi_Bacaan`)
   - `bucket-administrasi` — Dokumen administrasi (`Surat_Keputusan`, `Kalender_Akademik`, `Formulir_Layanan`)
   - `bucket-arsip` — Penyimpanan arsip akademik (`Arsip_Wisuda`, `Akreditasi_Prodi`, `Dokumen_Lama`)
   - Mendukung tombol **Inisialisasi Bucket Awal**, **Buat bucket**, dan **Hapus bucket** (beserta pembersihan isi otomatis dengan konfirmasi).

3. **Organisasi Folder, Drag & Drop, dan Validasi Format**
   - Pembuatan folder bersarang (`Folder baru`) menggunakan konvensi `.emptyFolderPlaceholder` Supabase.
   - Unggah dokumen via tombol maupun **Drag & Drop** dengan validasi format ketat: **PDF, DOCX, XLSX, atau JPG**.
   - Preview langsung untuk gambar **JPG** dan dokumen **PDF**, serta salin URL publik dan unduh file.

4. **Pencarian Dokumen Multi-Cakupan**
   - Pencarian instan berdasarkan nama file pada cakupan **Folder ini**, **Bucket ini**, atau **Semua bucket** lengkap dengan indikator lokasi path yang dapat diklik.

---

## Struktur Proyek

```text
├── .env.example                 # Template variabel lingkungan Supabase
├── index.html                   # Entry HTML & metadata
├── src/
│   ├── App.tsx                  # Orkestrasi layout & state aplikasi
│   ├── index.css                # Konfigurasi Tailwind CSS v4 & tipografi
│   ├── types/
│   │   └── storage.ts           # Definisi tipe TypeScript
│   ├── lib/
│   │   ├── supabase.ts          # Inisialisasi Supabase Client & fallback key
│   │   ├── storageService.ts    # Layanan CRUD Supabase Storage & pencarian
│   │   └── fileValidation.ts    # Validasi format PDF/DOCX/XLSX/JPG & preset bucket
│   └── components/
│       ├── Sidebar.tsx          # Daftar bucket, kapasitas terpakai & seeding
│       ├── Toolbar.tsx          # Breadcrumb path, pencarian & tombol aksi
│       ├── DropZone.tsx         # Area drag-and-drop & umpan balik validasi
│       ├── FileTable.tsx        # Daftar folder, file, ukuran, tanggal & aksi
│       └── Modals.tsx           # Modal buat bucket/folder, konfirmasi hapus, preview & setup
```

---

## Langkah Setup Supabase (Wajib untuk Akses Publik)

1. Buat proyek baru di [Supabase Dashboard](https://supabase.com/dashboard).
2. Buka **Project Settings → API**, salin **Project URL** (contoh: `https://xyzcompany.supabase.co`).
3. Buka **SQL Editor** di Supabase Dashboard, lalu jalankan query berikut agar aplikasi dapat membuat bucket dan mengelola dokumen secara publik menggunakan publishable/anon key:

```sql
-- 1. Izinkan operasi publik pada tabel bucket
DROP POLICY IF EXISTS "Public Access Buckets" ON storage.buckets;
CREATE POLICY "Public Access Buckets"
ON storage.buckets
FOR ALL
TO public
USING (true)
WITH CHECK (true);

-- 2. Izinkan operasi publik pada tabel objek file
DROP POLICY IF EXISTS "Public Access Objects" ON storage.objects;
CREATE POLICY "Public Access Objects"
ON storage.objects
FOR ALL
TO public
USING (true)
WITH CHECK (true);
```

---

## Menjalankan Secara Lokal

1. Salin file `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
2. Isi `VITE_SUPABASE_URL` di `.env` dengan URL proyek Supabase Anda. (`VITE_SUPABASE_ANON_KEY` sudah memiliki fallback default `sb_publishable_5Iy1QG7gEbvZLEhb4fKwYg_4AA-OcWX`, atau ganti dengan anon key proyek Anda).
3. Install dependensi dan jalankan server pengembangan:
   ```bash
   npm install
   npm run dev
   ```
4. Buka `http://localhost:3000` di browser.

---

## Build & Deploy ke Cloud

1. Build aplikasi produksi:
   ```bash
   npm run build
   ```
2. Output statis siap deploy berada di direktori `dist/` (kompatibel dengan Vercel, Netlify, Cloudflare Pages, atau Cloud Run).
3. Pastikan environment variable `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` telah ditambahkan pada pengaturan hosting Anda sebelum proses build.
