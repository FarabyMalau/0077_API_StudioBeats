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

// Cek koneksi server & database MySQL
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
app.listen(PORT, () => {
  console.log(`Server StudioBeats berjalan di http://localhost:${PORT}`);
});