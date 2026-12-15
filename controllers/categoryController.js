const db = require('../config/db');

const ALLOWED_CATEGORIES = [
  'Instrumen Musik',
  'Amplifier & Efek',
  'Mikrofon & Aksesori',
  'Audio & Mixing',
  'Monitoring Audio',
  'Perangkat Rekaman & Produksi'
];

// GET /api/categories?search=
exports.getAllCategories = async (req, res) => {
  try {
    const search = req.query.search ? `%${req.query.search.trim()}%` : '%%';
    const [rows] = await db.query(
      'SELECT * FROM categories WHERE name LIKE ? OR description LIKE ? ORDER BY id ASC',
      [search, search]
    );
    return res.status(200).json({
      success: true,
      message: 'Daftar kategori berhasil diambil.',
      data: rows
    });
  } catch (error) {
    console.error('Get Categories Error:', error);
    return res.status(500).json({ success: false, message: 'Gagal mengambil data kategori.' });
  }
};

// POST /api/categories
exports.createCategory = async (req, res) => {
  try {
    const { name, description } = req.body;
    const cleanName = name ? name.trim() : '';

    if (!ALLOWED_CATEGORIES.includes(cleanName)) {
      return res.status(400).json({
        success: false,
        message: 'Kategori tidak valid. Pilih salah satu dari 6 kategori standar StudioBeats.'
      });
    }

    const [existing] = await db.query('SELECT id FROM categories WHERE name = ?', [cleanName]);
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: `Kategori "${cleanName}" sudah terdaftar.`
      });
    }

    const [result] = await db.query(
      'INSERT INTO categories (name, description) VALUES (?, ?)',
      [cleanName, description ? description.trim() : null]
    );

    return res.status(201).json({
      success: true,
      message: 'Kategori berhasil ditambahkan.',
      data: { id: result.insertId, name: cleanName, description: description || null }
    });
  } catch (error) {
    console.error('Create Category Error:', error);
    return res.status(500).json({ success: false, message: 'Gagal menambahkan kategori.' });
  }
};

// PUT /api/categories/:id
exports.updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description } = req.body;
    const cleanName = name ? name.trim() : '';

    if (!ALLOWED_CATEGORIES.includes(cleanName)) {
      return res.status(400).json({
        success: false,
        message: 'Kategori tidak valid. Pilih salah satu dari 6 kategori standar StudioBeats.'
      });
    }

    const [duplicate] = await db.query(
      'SELECT id FROM categories WHERE name = ? AND id != ?',
      [cleanName, id]
    );
    if (duplicate.length > 0) {
      return res.status(409).json({
        success: false,
        message: `Kategori "${cleanName}" sudah digunakan pada data lain.`
      });
    }

    const [result] = await db.query(
      'UPDATE categories SET name = ?, description = ? WHERE id = ?',
      [cleanName, description ? description.trim() : null, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Kategori berhasil diperbarui.'
    });
  } catch (error) {
    console.error('Update Category Error:', error);
    return res.status(500).json({ success: false, message: 'Gagal memperbarui kategori.' });
  }
};

// DELETE /api/categories/:id
exports.deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await db.query('DELETE FROM categories WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Kategori tidak ditemukan.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Kategori berhasil dihapus.'
    });
  } catch (error) {
    console.error('Delete Category Error:', error);
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({
        success: false,
        message: 'Kategori tidak dapat dihapus karena masih digunakan oleh data alat musik.'
      });
    }
    return res.status(500).json({ success: false, message: 'Gagal menghapus kategori.' });
  }
};