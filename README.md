# 0077_API_StudioBeats

## 1. Deskripsi Proyek
REST API backend untuk aplikasi **StudioBeats** (Penyewaan Alat Musik & Booking Studio Musik) yang dibangun menggunakan Node.js, Express.js, MySQL, dan autentikasi JWT.

## 2. Teknologi yang Digunakan
* **Runtime & Framework:** Node.js, Express.js
* **Database:** MySQL (`db_studiobeats`)
* **Keamanan & Auth:** JSON Web Token (Access & Refresh Token), bcryptjs

## 3. Struktur Endpoint Utama
* **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`
* **Kategori:** `GET /api/categories?search=`, `POST /api/categories`, `PUT /api/categories/:id`, `DELETE /api/categories/:id`
* **Alat Musik:** `GET /api/instruments?search=`, `POST /api/instruments`, `PUT /api/instruments/:id`, `DELETE /api/instruments/:id`
* **Studio:** `GET /api/studios?search=`, `POST /api/studios`, `PUT /api/studios/:id`, `DELETE /api/studios/:id`
* **Penyewaan Alat:** `GET /api/rentals?search=`, `POST /api/rentals`, `PUT /api/rentals/:id`, `DELETE /api/rentals/:id`
* **Booking Studio:** `GET /api/bookings?search=`, `POST /api/bookings`, `PUT /api/bookings/:id`, `DELETE /api/bookings/:id`

## 4. Progress Mingguan (Weekly Progress)

Berikut adalah linimasa pengembangan backend proyek StudioBeats yang direkonstruksi secara riil berdasarkan riwayat git commit:

### 📅 Week 9 (30 November 2026)
* **Inisialisasi & Setup Lingkungan API** ( `106a46f` , `8b1f494` , `c3f891a` , `47407b5` ): Initial commit repository, konfigurasi `package.json`, perbaikan encoding `.gitignore`, `.env.example`, koneksi pool MySQL (`config/db.js`), dan server dasar Express.js (`index.js`).
* **Perancangan & Pembuatan Database MySQL** ( `0e001a6` ): Pembuatan skema database `db_studiobeats` (`database.sql`) dengan 6 tabel relasional (`users`, `categories`, `instruments`, `studios`, `rentals`, `studio_bookings`) beserta data awal.

### 📅 Week 10 (7 Desember 2026)
* **Sistem Autentikasi JWT & Otorisasi Role** *(Planned)*: Implementasi endpoint `/register`, `/login`, dan `/refresh` dengan hashing `bcrypt` serta middleware verifikasi token dan peran (`admin` & `customer`).

### 📅 Week 11 (14 Desember 2026)
* **Modul CRUDS Master Data (Kategori, Alat Musik & Studio)** *(Planned)*: Implementasi endpoint Create, Read, Update, Delete, dan Search (`?search=`) untuk `categories`, `instruments`, dan `studios`.

### 📅 Week 12 (21 Desember 2026)
* **Modul CRUDS Transaksi (Penyewaan Alat & Booking Studio)** *(Planned)*: Implementasi endpoint CRUDS untuk transaksi `rentals` dan `studio_bookings` beserta perhitungan total biaya otomatis.

### 📅 Week 13 – Week 16
* **Pengujian Endpoint, Validasi & Finalisasi Dokumentasi** *(Planned)*: Pengujian seluruh endpoint menggunakan Postman, penyempurnaan validasi response JSON, dan kelengkapan dokumentasi README.
