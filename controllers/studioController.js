const db = require('../config/db');

// GET /api/studios?search=
exports.getAllStudios = async (req, res) => {
  try {
    const search = req.query.search ? `%${req.query.search.trim()}%` : '%%';
    const [rows] = await db.query(
      'SELECT * FROM studios WHERE name LIKE ? ORDER BY id DESC',
      [search]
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
    if (!name || price_per_hour == null) {
      return res.status(400).json({
        success: false,
        message: 'Nama studio dan tarif per jam wajib diisi.'
      });
    }

    const validStatuses = ['Tersedia', 'Penuh', 'Maintenance'];
    const studioStatus = validStatuses.includes(status) ? status : 'Tersedia';

    const [result] = await db.query(
      'INSERT INTO studios (name, price_per_hour, facilities, status) VALUES (?, ?, ?, ?)',
      [name.trim(), Number(price_per_hour), facilities || null, studioStatus]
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
    if (!name || price_per_hour == null) {
      return res.status(400).json({
        success: false,
        message: 'Nama studio dan tarif per jam wajib diisi.'
      });
    }

    const validStatuses = ['Tersedia', 'Penuh', 'Maintenance'];
    const studioStatus = validStatuses.includes(status) ? status : 'Tersedia';

    const [result] = await db.query(
      'UPDATE studios SET name = ?, price_per_hour = ?, facilities = ?, status = ? WHERE id = ?',
      [name.trim(), Number(price_per_hour), facilities || null, studioStatus, id]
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