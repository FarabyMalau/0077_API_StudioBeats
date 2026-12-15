const db = require('../config/db');

// GET /api/instruments?search=
exports.getAllInstruments = async (req, res) => {
  try {
    const search = req.query.search ? `%${req.query.search.trim()}%` : '%%';
    const [rows] = await db.query(
      `SELECT i.*, c.name AS category_name 
       FROM instruments i 
       LEFT JOIN categories c ON i.category_id = c.id 
       WHERE i.name LIKE ? 
       ORDER BY i.id DESC`,
      [search]
    );
    return res.status(200).json({
      success: true,
      message: 'Daftar alat musik berhasil diambil.',
      data: rows
    });
  } catch (error) {
    console.error('Get Instruments Error:', error);
    return res.status(500).json({ success: false, message: 'Gagal mengambil data alat musik.' });
  }
};

// POST /api/instruments
exports.createInstrument = async (req, res) => {
  try {
    const { category_id, name, price_per_day, stock, description } = req.body;
    if (!category_id || !name || price_per_day == null) {
      return res.status(400).json({
        success: false,
        message: 'Kategori, nama alat musik, dan tarif per hari wajib diisi.'
      });
    }

    const [result] = await db.query(
      'INSERT INTO instruments (category_id, name, price_per_day, stock, description) VALUES (?, ?, ?, ?, ?)',
      [category_id, name.trim(), Number(price_per_day), Number(stock ?? 1), description || null]
    );

    return res.status(201).json({
      success: true,
      message: 'Alat musik berhasil ditambahkan.',
      data: { id: result.insertId }
    });
  } catch (error) {
    console.error('Create Instrument Error:', error);
    return res.status(500).json({ success: false, message: 'Gagal menambahkan alat musik.' });
  }
};

// PUT /api/instruments/:id
exports.updateInstrument = async (req, res) => {
  try {
    const { id } = req.params;
    const { category_id, name, price_per_day, stock, description } = req.body;
    if (!category_id || !name || price_per_day == null) {
      return res.status(400).json({
        success: false,
        message: 'Kategori, nama alat musik, dan tarif per hari wajib diisi.'
      });
    }

    const [result] = await db.query(
      'UPDATE instruments SET category_id = ?, name = ?, price_per_day = ?, stock = ?, description = ? WHERE id = ?',
      [category_id, name.trim(), Number(price_per_day), Number(stock ?? 1), description || null, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Alat musik tidak ditemukan.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Data alat musik berhasil diperbarui.'
    });
  } catch (error) {
    console.error('Update Instrument Error:', error);
    return res.status(500).json({ success: false, message: 'Gagal memperbarui alat musik.' });
  }
};

// DELETE /api/instruments/:id
exports.deleteInstrument = async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await db.query('DELETE FROM instruments WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Alat musik tidak ditemukan.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Alat musik berhasil dihapus.'
    });
  } catch (error) {
    console.error('Delete Instrument Error:', error);
    return res.status(500).json({ success: false, message: 'Gagal menghapus alat musik.' });
  }
};