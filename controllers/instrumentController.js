const db = require('../config/db');

// GET /api/instruments?search=
exports.getAllInstruments = async (req, res) => {
  try {
    const search = req.query.search ? `%${req.query.search.trim()}%` : '%%';
    const [rows] = await db.query(
      `SELECT i.*, c.name AS category_name 
       FROM instruments i 
       LEFT JOIN categories c ON i.category_id = c.id 
       WHERE i.name LIKE ? OR c.name LIKE ? OR i.description LIKE ?
       ORDER BY i.id DESC`,
      [search, search, search]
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
    const price = Number(price_per_day);
    const unitStock = stock === undefined || stock === null ? 1 : Number(stock);

    if (!category_id || !name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Kategori dan nama alat musik wajib diisi.'
      });
    }
    if (!Number.isInteger(price) || price <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Tarif sewa per hari harus berupa angka lebih dari 0.'
      });
    }
    if (!Number.isInteger(unitStock) || unitStock < 0) {
      return res.status(400).json({
        success: false,
        message: 'Stok unit harus berupa angka minimal 0.'
      });
    }

    const [result] = await db.query(
      'INSERT INTO instruments (category_id, name, price_per_day, stock, description) VALUES (?, ?, ?, ?, ?)',
      [category_id, name.trim(), price, unitStock, description ? description.trim() : null]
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
    const price = Number(price_per_day);
    const unitStock = stock === undefined || stock === null ? 1 : Number(stock);

    if (!category_id || !name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Kategori dan nama alat musik wajib diisi.'
      });
    }
    if (!Number.isInteger(price) || price <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Tarif sewa per hari harus berupa angka lebih dari 0.'
      });
    }
    if (!Number.isInteger(unitStock) || unitStock < 0) {
      return res.status(400).json({
        success: false,
        message: 'Stok unit harus berupa angka minimal 0.'
      });
    }

    const [result] = await db.query(
      'UPDATE instruments SET category_id = ?, name = ?, price_per_day = ?, stock = ?, description = ? WHERE id = ?',
      [category_id, name.trim(), price, unitStock, description ? description.trim() : null, id]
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