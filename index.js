const express = require('express');
const cors = require('cors');
require('dotenv').config();
const db = require('./config/db');

const app = express();
app.use(cors());
app.use(express.json());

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

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server StudioBeats berjalan di http://localhost:${PORT}`);
});