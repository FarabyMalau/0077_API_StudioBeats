const express = require('express');
const cors = require('cors');
require('dotenv').config();
const db = require('./config/db');
const { sendSuccess, sendError } = require('./utils/response');

// Import Routes
const authRoutes = require('./routes/authRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const instrumentRoutes = require('./routes/instrumentRoutes');
const studioRoutes = require('./routes/studioRoutes');
const rentalRoutes = require('./routes/rentalRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const profileRoutes = require('./routes/profileRoutes');

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Logger HTTP ringkas untuk memudahkan verifikasi auto-refresh (tidak mencetak token/password)
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[HTTP] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${duration}ms)`);
  });
  next();
});

const STANDARD_CATEGORIES = [
  { name: 'Drum & Perkusi', description: 'Drum Set, Cajon, Tamborin.' },
  { name: 'Gitar', description: 'Gitar Elektrik, Gitar Akustik, Ukulele.' },
  { name: 'Bass', description: 'Bass Elektrik.' },
  { name: 'Keyboard & Piano', description: 'Keyboard, Piano, Synthesizer.' },
  { name: 'Instrumen Gesek', description: 'Biola.' },
  { name: 'Instrumen Tiup', description: 'Seruling, Saxophone, Terompet, Harmonika.' }
];

const STANDARD_INSTRUMENTS = [
  { category: 'Drum & Perkusi', name: 'Pearl Export Series EXX725S', price_per_day: 250000, stock: 2, description: '[Jenis: Drum Set] Full drum set 5-piece lengkap dengan cymbal set, pedal, dan drum throne.' },
  { category: 'Drum & Perkusi', name: 'Meinl Headliner Snare Cajon', price_per_day: 65000, stock: 4, description: '[Jenis: Cajon] Cajon akustik kayu birch dengan internal snare wires dan tas pelindung.' },
  { category: 'Drum & Perkusi', name: 'LP (Latin Percussion) Cyclops Tambourine', price_per_day: 30000, stock: 5, description: '[Jenis: Tamborin] Tamborin ergonomis dengan jingle baja anti-karat.' },
  { category: 'Gitar', name: 'Fender Stratocaster Player', price_per_day: 150000, stock: 3, description: '[Jenis: Gitar Elektrik] Gitar elektrik pickup SSS, termasuk softcase, strap, dan kabel jack.' },
  { category: 'Gitar', name: 'Yamaha FG800 Acoustic', price_per_day: 85000, stock: 4, description: '[Jenis: Gitar Akustik] Gitar akustik dreadnought solid spruce top, termasuk gigbag dan pick.' },
  { category: 'Gitar', name: 'Kala KA-15S Soprano Ukulele', price_per_day: 45000, stock: 5, description: '[Jenis: Ukulele] Ukulele soprano kayu mahoni dengan senar Aquila Super Nylgut.' },
  { category: 'Bass', name: 'Ibanez SR300E Electric Bass', price_per_day: 135000, stock: 3, description: '[Jenis: Bass Elektrik] Bass elektrik 4-senar aktif dengan 3-band EQ, termasuk softcase dan kabel.' },
  { category: 'Keyboard & Piano', name: 'Yamaha PSR-SX700 Arranger', price_per_day: 200000, stock: 2, description: '[Jenis: Keyboard] Keyboard arranger 61-tuts lengkap dengan stand X, adaptor, dan pedal sustain.' },
  { category: 'Keyboard & Piano', name: 'Roland FP-30X Digital Piano', price_per_day: 220000, stock: 2, description: '[Jenis: Piano] Digital piano 88-tuts weighted hammer action, stand kayu, dan pedal sustain.' },
  { category: 'Keyboard & Piano', name: 'Roland JUNO-DS61 Synthesizer', price_per_day: 185000, stock: 2, description: '[Jenis: Synthesizer] Synthesizer 61-tuts ringan untuk panggung dan studio, termasuk softcase.' },
  { category: 'Instrumen Gesek', name: 'Yamaha V5SA Acoustic Violin 4/4', price_per_day: 95000, stock: 3, description: '[Jenis: Biola] Biola ukuran 4/4 solid spruce top, lengkap dengan bow, rosin, dan hardcase.' },
  { category: 'Instrumen Tiup', name: 'Yamaha YFL-222 Standard Flute', price_per_day: 90000, stock: 3, description: '[Jenis: Seruling] Seruling flute nickel-silver closed-hole dengan hardcase dan cleaning rod.' },
  { category: 'Instrumen Tiup', name: 'Yamaha YAS-280 Alto Saxophone', price_per_day: 190000, stock: 2, description: '[Jenis: Saxophone] Alto saxophone gold lacquer lengkap dengan mouthpiece, neck strap, dan case.' },
  { category: 'Instrumen Tiup', name: 'Yamaha YTR-2330 Standard Trumpet', price_per_day: 110000, stock: 2, description: '[Jenis: Terompet] Terompet Bb yellow brass bell lengkap dengan mouthpiece 11B4 dan hardcase.' },
  { category: 'Instrumen Tiup', name: 'Hohner Special 20 Diatonic (Key of C)', price_per_day: 35000, stock: 5, description: '[Jenis: Harmonika] Harmonika diatonis nada dasar C dengan comb ABS dan kotak penyimpanan.' }
];

function validateAuthEnv() {
  if (!process.env.JWT_SECRET || !process.env.JWT_REFRESH_SECRET) {
    console.warn('[PERINGATAN] JWT_SECRET atau JWT_REFRESH_SECRET belum diset di .env!');
  } else if (process.env.JWT_SECRET === process.env.JWT_REFRESH_SECRET) {
    console.warn('[PERINGATAN] JWT_SECRET dan JWT_REFRESH_SECRET sebaiknya memakai nilai berbeda.');
  }
}

// Hanya mengisi data awal ketika tabel kosong agar data buatan/editan Admin tidak terhapus saat restart
async function seedInitialMasterDataIfEmpty() {
  try {
    const [catCountRows] = await db.query('SELECT COUNT(*) AS cnt FROM categories');
    if (Number(catCountRows[0].cnt) === 0) {
      for (const cat of STANDARD_CATEGORIES) {
        await db.query(
          'INSERT INTO categories (name, description) VALUES (?, ?)',
          [cat.name, cat.description]
        );
      }
      console.log('Seed awal 6 kategori StudioBeats berhasil.');
    }

    const [instCountRows] = await db.query('SELECT COUNT(*) AS cnt FROM instruments');
    if (Number(instCountRows[0].cnt) === 0) {
      const [categories] = await db.query('SELECT id, name FROM categories');
      const categoryIdMap = {};
      for (const row of categories) {
        categoryIdMap[row.name] = row.id;
      }

      let inserted = 0;
      for (const item of STANDARD_INSTRUMENTS) {
        const catId = categoryIdMap[item.category];
        if (!catId) continue;
        await db.query(
          'INSERT INTO instruments (category_id, name, price_per_day, stock, description) VALUES (?, ?, ?, ?, ?)',
          [catId, item.name, item.price_per_day, item.stock, item.description]
        );
        inserted += 1;
      }
      console.log(`Seed awal ${inserted} alat musik StudioBeats berhasil.`);
    }
  } catch (err) {
    console.error('Gagal melakukan seed awal master data:', err.message);
  }
}

app.get('/', async (req, res) => {
  try {
    await db.query('SELECT 1');
    return sendSuccess(res, 200, 'StudioBeats REST API & MySQL Connected!', {
      database: 'connected'
    });
  } catch (error) {
    console.error('Health Check Error:', error.message);
    return sendError(res, 500, 'Koneksi database gagal.', 'DB_CONNECTION_FAILED');
  }
});

// Daftarkan Endpoint API
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/instruments', instrumentRoutes);
app.use('/api/studios', studioRoutes);
app.use('/api/rentals', rentalRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/profile', profileRoutes);

// Catch-all 404 JSON (menggantikan HTML default Express)
app.use((req, res) => {
  return sendError(
    res,
    404,
    `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
    'ROUTE_NOT_FOUND'
  );
});

// Global Error Handler JSON
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') {
    return sendError(res, 413, 'Ukuran data request melebihi batas maksimum.', 'PAYLOAD_TOO_LARGE');
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, 400, 'Format JSON pada body request tidak valid.', 'INVALID_JSON');
  }
  if (err && err.code === 'ER_DUP_ENTRY') {
    return sendError(res, 409, 'Data duplikat sudah terdaftar.', 'DUPLICATE_ENTRY');
  }
  if (err && err.code === 'ER_NO_REFERENCED_ROW_2') {
    return sendError(res, 400, 'Data referensi terkait tidak ditemukan.', 'INVALID_REFERENCE');
  }
  if (err && err.code === 'ER_ROW_IS_REFERENCED_2') {
    return sendError(res, 409, 'Data masih digunakan oleh transaksi lain dan tidak dapat dihapus.', 'RESOURCE_IN_USE');
  }
  console.error('Unhandled Server Error:', err);
  return sendError(res, 500, 'Terjadi kesalahan internal pada server.', 'INTERNAL_SERVER_ERROR');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  validateAuthEnv();
  console.log(`Server StudioBeats berjalan di http://localhost:${PORT}`);
  await seedInitialMasterDataIfEmpty();
});
