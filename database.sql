CREATE DATABASE IF NOT EXISTS db_studiobeats;
USE db_studiobeats;

-- 1. Tabel Users
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('admin', 'customer') NOT NULL DEFAULT 'customer',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Tabel Categories
CREATE TABLE categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT
);

-- 3. Tabel Instruments
CREATE TABLE instruments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    category_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    price_per_day INT NOT NULL,
    stock INT NOT NULL DEFAULT 1,
    description TEXT,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
);

-- 4. Tabel Studios
CREATE TABLE studios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    price_per_hour INT NOT NULL,
    facilities TEXT,
    status ENUM('Tersedia', 'Penuh', 'Maintenance') NOT NULL DEFAULT 'Tersedia'
);

-- 5. Tabel Rentals (Penyewaan Alat Musik)
CREATE TABLE rentals (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    instrument_id INT NOT NULL,
    rental_date DATE NOT NULL,
    duration_days INT NOT NULL,
    total_price INT NOT NULL,
    status ENUM('Pending', 'Dikonfirmasi', 'Selesai', 'Dibatalkan') NOT NULL DEFAULT 'Pending',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (instrument_id) REFERENCES instruments(id) ON DELETE CASCADE
);

-- 6. Tabel Studio Bookings (Booking Studio)
CREATE TABLE studio_bookings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    studio_id INT NOT NULL,
    booking_date DATE NOT NULL,
    start_time TIME NOT NULL,
    duration_hours INT NOT NULL,
    total_price INT NOT NULL,
    status ENUM('Pending', 'Dikonfirmasi', 'Selesai', 'Dibatalkan') NOT NULL DEFAULT 'Pending',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (studio_id) REFERENCES studios(id) ON DELETE CASCADE
);

-- Data Awal (Seed Data)
INSERT INTO categories (name, description) VALUES
('Gitar', 'Gitar elektrik, akustik, dan bass'),
('Drum', 'Drum set akustik dan perkusi'),
('Keyboard', 'Keyboard workstation dan synthesizer'),
('Amplifier', 'Ampli gitar, bass, dan sound system');

INSERT INTO instruments (category_id, name, price_per_day, stock, description) VALUES
(1, 'Fender Stratocaster Player', 150000, 3, 'Gitar elektrik warna sunburst lengkap dengan softcase dan kabel'),
(2, 'Pearl Export Drum Set', 350000, 2, 'Set drum akustik 5-piece lengkap dengan cymbal'),
(3, 'Yamaha PSR-SX700', 250000, 2, 'Keyboard arranger workstation dengan stand X'),
(4, 'Marshall MG50GFX', 120000, 4, 'Amplifier gitar 50 Watt dengan efek bawaan');

INSERT INTO studios (name, price_per_hour, facilities, status) VALUES
('Studio Alamak - Reguler', 60000, 'AC, Drum Pearl, 2 Ampli Gitar, 1 Ampli Bass, Keyboard, 2 Mic', 'Tersedia'),
('Studio Hihu - VIP Recording', 100000, 'AC, Ruangan Kedap Suara, Full Set Alat Band, Mixer Digital, Recording Ready', 'Tersedia');