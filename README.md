# 0077_API_StudioBeats

## 1. Deskripsi Proyek
REST API backend untuk aplikasi **StudioBeats** (Penyewaan Alat Musik & Booking Studio Musik) yang dibangun menggunakan Node.js, Express.js, MySQL, dan autentikasi JWT.

## 2. Teknologi yang Digunakan
- **Runtime & Framework:** Node.js, Express.js
- **Database:** MySQL (`db_studiobeats`)
- **Keamanan & Auth:** JSON Web Token (Access & Refresh Token), `bcryptjs`

## 3. Struktur Endpoint Utama
- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`
- **Kategori:** `GET /api/categories?search=`, `POST /api/categories`, `PUT /api/categories/:id`, `DELETE /api/categories/:id`
- **Alat Musik:** `GET /api/instruments?search=`, `POST /api/instruments`, `PUT /api/instruments/:id`, `DELETE /api/instruments/:id`
- **Studio:** `GET /api/studios?search=`, `POST /api/studios`, `PUT /api/studios/:id`, `DELETE /api/studios/:id`
- **Penyewaan Alat:** `GET /api/rentals?search=`, `POST /api/rentals`, `PUT /api/rentals/:id`, `DELETE /api/rentals/:id`
- **Booking Studio:** `GET /api/bookings?search=`, `POST /api/bookings`, `PUT /api/bookings/:id`, `DELETE /api/bookings/:id`
- **Profil & Ringkasan:** `GET /api/profile`, `PUT /api/profile`, `PUT /api/profile/password`

## 4. Progress Mingguan (Weekly Progress)
Berikut adalah linimasa pengembangan backend proyek StudioBeats yang direkonstruksi secara riil berdasarkan riwayat git commit:

- **📅 Week 9 (30 November 2026)**
  - **Inisialisasi & Setup Lingkungan API** (`106a46f`, `8b1f494`, `c3f891a`, `47407b5`): Initial commit repository, konfigurasi `package.json`, perbaikan encoding `.gitignore`, `.env.example`, koneksi pool MySQL (`config/db.js`), dan server dasar Express.js (`index.js`).
  - **Perancangan & Pembuatan Database MySQL** (`0e001a6`): Pembuatan skema database `db_studiobeats` (`database.sql`) dengan 6 tabel relasional (`users`, `categories`, `instruments`, `studios`, `rentals`, `studio_bookings`) beserta data awal.
- **📅 Week 10 (15 Desember 2026)**
  - **Sistem Autentikasi JWT & Otorisasi Role** (`28b3e9c`): Implementasi endpoint `POST /api/auth/register`, `POST /api/auth/login`, dan `POST /api/auth/refresh` dengan hashing `bcryptjs`, serta middleware verifikasi JWT (`verifyToken`) dan pembatasan akses peran (`isAdmin`).
- **📅 Week 11 (16 Desember 2026)**
  - **Modul CRUDS Master Data (Kategori, Alat Musik & Studio)** (`4f82838`, `2e15708`, `378cc37`, `71ae1f8`, `b11bcbd`): Implementasi endpoint Create, Read, Update, Delete, dan Search (`?search=`) untuk `categories`, `instruments`, dan `studios`, pembatasan serta sinkronisasi otomatis 6 kategori standar (`syncStandardCategories`) dan auto-seed 15 alat musik bermerek, pembaruan dokumentasi Week 11, pencarian alat berdasarkan nama/jenis/kategori, dan validasi input numerik positif.
- **📅 Week 12 (20 Desember 2026)**
  - **Modul CRUDS Transaksi (Penyewaan Alat & Booking Studio)** (`a246f34`, `bbc66f9`, `2080353`, `b2100f6`, `f9a83c1`): Pendaftaran route `/api/rentals` dan `/api/bookings` pada `index.js`, implementasi fungsionalitas manajemen booking studio (`bookingController.js`) dan penyewaan alat musik (`rentalController.js`), serta penambahan file route `bookingRoutes.js` dan `rentalRoutes.js` dengan operasi CRUD.
- **📅 Week 13 (20 Desember 2026)**
  - **Standarisasi Response & Penanganan Error Autentikasi** (`4f930d9`, `ae94e38`, `a293622`, `60bfce3`, `18c7c7b`, `2cb60c6`, `e8ce34f`): Revisi detail dan progres `README.md`, penyempurnaan setup server Express dengan logging serta error handler (`index.js`), peningkatan controller autentikasi dalam penanganan error dan pembuatan token (`authController.js`), refaktor logika verifikasi token (`authMiddleware.js`), penambahan utilitas response sukses/error terstandar (`utils/response.js`), merge ke branch `main`, serta pembaruan dokumentasi Week 13.
- **📅 Week 14 (21 Desember 2026)**
  - **Endpoint Profil & Ringkasan Data Pengguna** (`c4d75ce`, `3ecbea2`, `c319e4b`): Penambahan endpoint pengelolaan data profil pengguna (`GET /api/profile`, `PUT /api/profile`, `PUT /api/profile/password`) melalui `profileController.js` dan `profileRoutes.js` yang didaftarkan pada `index.js`, query agregasi ringkasan transaksi serta relasi JOIN riwayat terbaru (termasuk perhitungan `end_time` booking dari `start_time + duration_hours`), penanganan error password lama dengan status `400`, merge ke branch `main`, serta revisi `README.md` untuk endpoint profil pengguna.
- **📅 Week 15 (23 Desember 2026)**
  - **Penguatan Validasi Input, Standarisasi Response & Penyelarasan Aturan Bisnis** (`368cb11`, `2024c46`): Penguatan validasi input dan standarisasi respons menggunakan `utils/response.js` pada `authController.js`, `categoryController.js`, `instrumentController.js`, dan `studioController.js` (sanitasi spasi/karakter tersembunyi, batas panjang `name`/`email` 100 karakter, batas password 6–72 byte bcrypt, parser integer ketat, cek keberadaan ID sebelum duplikat, penolakan status studio di luar enum, dan penanganan konflik relasi `409`), penyelarasan jam operasional mulai booking studio (`08:00–22:00`, selesai maks. `24:00`) serta standarisasi respons dengan kode error terstruktur pada `rentalController.js` dan `bookingController.js`, dan verifikasi skenario positif maupun negatif pada seluruh endpoint API.
- **📅 Week 16 (23 Desember 2026)**
  - **Penyelarasan Akhir SRS v1.1 & Finalisasi Dokumentasi** (`7f38a10`, `9df0e00`): Mengganti sinkronisasi otomatis kategori pada `index.js` menjadi seeding awal non-destruktif (`seedInitialMasterDataIfEmpty`) agar kategori/alat buatan atau editan Admin tidak terhapus saat restart, membuka dukungan kategori bebas `1–100` karakter pada `categoryController.js` (`REQ-08`, `REQ-10`), menambahkan izin `DELETE` transaksi berstatus `Pending` untuk Customer pemilik transaksi pada `rentalController.js`, `bookingController.js`, `rentalRoutes.js`, dan `bookingRoutes.js` (`REQ-26`, `REQ-31`), serta finalisasi `README.md` sesuai `SRS-StudioBeats-v1.0` (v1.1).
