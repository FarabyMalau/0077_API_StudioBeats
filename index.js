const express = require('express');
const cors = require('cors');
require('dotenv').config();
const db = require('./config/db');

// Import Routes
const authRoutes = require('./routes/authRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const instrumentRoutes = require('./routes/instrumentRoutes');
const studioRoutes = require('./routes/studioRoutes');

const app = express();
app.use(cors());
app.use(express.json());

const STANDARD_CATEGORIES = [
  {
    name: 'Instrumen Musik',
    description: 'Drum Set & Perkusi, Gitar Elektrik, Gitar Akustik, Bass Elektrik, Keyboard & Synthesizer, Piano.'
  },
  {
    name: 'Amplifier & Efek',
    description: 'Guitar Amplifier, Bass Amplifier, Effect Pedal, Multi-Effects Processor, DI Box (Direct Injection Box).'
  },
  {
    name: 'Mikrofon & Aksesori',
    description: 'Mikrofon Vokal, Mikrofon Instrumen, Microphone Stand, Pop Filter, Kabel Mikrofon.'
  },
  {
    name: 'Audio & Mixing',
    description: 'Audio Mixer, Audio Interface, Digital Mixer, Signal Processor.'
  },
  {
    name: 'Monitoring Audio',
    description: 'Studio Monitor Speaker, Headphone Monitoring, Headphone Amplifier.'
  },
  {
    name: 'Perangkat Rekaman & Produksi',
    description: 'Komputer / Laptop, DAW (Digital Audio Workstation), MIDI Controller, MIDI Keyboard, Perangkat Rekaman Digital.'
  }
];

async function syncStandardCategories() {
  try {
    const allowedNames = STANDARD_CATEGORIES.map((c) => c.name);
    const placeholders = allowedNames.map(() => '?').join(', ');

    // Hapus kategori lama di luar 6 standar yang tidak sedang dipakai di tabel instruments
    await db.query(
      `DELETE FROM categories 
       WHERE name NOT IN (${placeholders}) 
       AND id NOT IN (SELECT DISTINCT category_id FROM instruments)`,
      allowedNames
    );

    // Pastikan ke-6 kategori standar tersedia di database
    for (const cat of STANDARD_CATEGORIES) {
      const [rows] = await db.query('SELECT id FROM categories WHERE name = ?', [cat.name]);
      if (rows.length === 0) {
        await db.query('INSERT INTO categories (name, description) VALUES (?, ?)', [
          cat.name,
          cat.description
        ]);
      }
    }
    console.log('Sinkronisasi 6 kategori standar StudioBeats berhasil.');
  } catch (err) {
    console.error('Gagal sinkronisasi kategori standar:', err.message);
  }
}

app.get('/', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({
      status: true,
      message: 'StudioBeats REST API & MySQL Connected!'
    });
  } catch (error) {
    res.status(500).json({
      status: false,
      message: 'Database connection failed',
      error: error.message
    });
  }
});

// Daftarkan Endpoint API
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/instruments', instrumentRoutes);
app.use('/api/studios', studioRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  console.log(`Server StudioBeats berjalan di http://localhost:${PORT}`);
  await syncStandardCategories();
});