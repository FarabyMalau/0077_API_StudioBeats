const db = require('../config/db');

// GET /api/studios?search=
exports.getAllStudios = async (req, res) => {
  try {
    const search = req.query.search ? `%${req.query.search.trim()}%` : '%%';
    const [rows] = await db.query(
      'SELECT * FROM studios WHERE name LIKE ? OR facilities LIKE ? ORDER BY id DESC',
      [search, search]
    );
    return res.status(200).json({
      success: true,
      message: 'Daftar studio berhasil diambil.',
      data: rows
    });
  } catch (error) {
    console.error('Get Studios Error:', error);
    return res.status(500).json({ success: false, message: 'Gagal mengambil data studio.' });
  }
};

// POST /api/studios
exports.createStudio = async (req, res) => {
  try {
    const { name, price_per_hour, facilities, status } = req.body;
    const price = Number(price_per_hour);

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Nama studio wajib diisi.'
      });
    }
    if (!Number.isInteger(price) || price <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Tarif studio per jam harus berupa angka lebih dari 0.'
      });
    }

    const validStatuses = ['Tersedia', 'Penuh', 'Maintenance'];
    const studioStatus = validStatuses.includes(status) ? status : 'Tersedia';

    const [result] = await db.query(
      'INSERT INTO studios (name, price_per_hour, facilities, status) VALUES (?, ?, ?, ?)',
      [name.trim(), price, facilities ? facilities.trim() : null, studioStatus]
    );

    return res.status(201).json({
      success: true,
      message: 'Studio musik berhasil ditambahkan.',
      data: { id: result.insertId }
    });
  } catch (error) {
    console.error('Create Studio Error:', error);
    return res.status(500).json({ success: false, message: 'Gagal menambahkan studio musik.' });
  }
};

// PUT /api/studios/:id
exports.updateStudio = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, price_per_hour, facilities, status } = req.body;
    const price = Number(price_per_hour);

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Nama studio wajib diisi.'
      });
    }
    if (!Number.isInteger(price) || price <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Tarif studio per jam harus berupa angka lebih dari 0.'
      });
    }

    const validStatuses = ['Tersedia', 'Penuh', 'Maintenance'];
    const studioStatus = validStatuses.includes(status) ? status : 'Tersedia';

    const [result] = await db.query(
      'UPDATE studios SET name = ?, price_per_hour = ?, facilities = ?, status = ? WHERE id = ?',
      [name.trim(), price, facilities ? facilities.trim() : null, studioStatus, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Studio musik tidak ditemukan.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Data studio musik berhasil diperbarui.'
    });
  } catch (error) {
    console.error('Update Studio Error:', error);
    return res.status(500).json({ success: false, message: 'Gagal memperbarui studio musik.' });
  }
};

// DELETE /api/studios/:id
exports.deleteStudio = async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await db.query('DELETE FROM studios WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Studio musik tidak ditemukan.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Studio musik berhasil dihapus.'
    });
  } catch (error) {
    console.error('Delete Studio Error:', error);
    return res.status(500).json({ success: false, message: 'Gagal menghapus studio musik.' });
  }
};