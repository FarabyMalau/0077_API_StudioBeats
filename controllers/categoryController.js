const db = require('../config/db');
const { sendSuccess, sendError } = require('../utils/response');

const ALLOWED_CATEGORIES = [
  'Drum & Perkusi',
  'Gitar',
  'Bass',
  'Keyboard & Piano',
  'Instrumen Gesek',
  'Instrumen Tiup'
];
const MAX_INT_SIGNED = 2147483647;

function parseStrictPositiveInt(value) {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 && value <= MAX_INT_SIGNED ? value : null;
  }
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const num = Number(value.trim());
    return Number.isSafeInteger(num) && num > 0 && num <= MAX_INT_SIGNED ? num : null;
  }
  return null;
}

// GET /api/categories?search=
exports.getAllCategories = async (req, res) => {
  try {
    const rawSearch = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
    const like = `%${rawSearch}%`;
    const [rows] = await db.query(
      'SELECT * FROM categories WHERE name LIKE ? OR description LIKE ? ORDER BY id ASC',
      [like, like]
    );
    return sendSuccess(res, 200, 'Daftar kategori berhasil diambil.', rows);
  } catch (error) {
    console.error('Get Categories Error:', error);
    return sendError(res, 500, 'Gagal mengambil data kategori.', 'INTERNAL_SERVER_ERROR');
  }
};

// POST /api/categories
exports.createCategory = async (req, res) => {
  try {
    const body = req.body || {};
    const cleanName = typeof body.name === 'string' ? body.name.trim() : '';

    if (body.description !== undefined && body.description !== null && typeof body.description !== 'string') {
      return sendError(res, 400, 'Deskripsi kategori harus berupa teks.', 'INVALID_DESCRIPTION');
    }
    const cleanDescription = typeof body.description === 'string' ? body.description.trim() || null : null;

    if (!ALLOWED_CATEGORIES.includes(cleanName)) {
      return sendError(
        res,
        400,
        'Kategori tidak valid. Pilih salah satu dari 6 kategori alat musik StudioBeats.',
        'INVALID_CATEGORY'
      );
    }

    const [existing] = await db.query('SELECT id FROM categories WHERE name = ?', [cleanName]);
    if (existing.length > 0) {
      return sendError(res, 409, `Kategori "${cleanName}" sudah terdaftar.`, 'CATEGORY_EXISTS');
    }

    const [result] = await db.query(
      'INSERT INTO categories (name, description) VALUES (?, ?)',
      [cleanName, cleanDescription]
    );

    return sendSuccess(res, 201, 'Kategori berhasil ditambahkan.', {
      id: result.insertId,
      name: cleanName,
      description: cleanDescription
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return sendError(res, 409, 'Kategori tersebut sudah terdaftar.', 'CATEGORY_EXISTS');
    }
    console.error('Create Category Error:', error);
    return sendError(res, 500, 'Gagal menambahkan kategori.', 'INTERNAL_SERVER_ERROR');
  }
};

// PUT /api/categories/:id
exports.updateCategory = async (req, res) => {
  try {
    const categoryId = parseStrictPositiveInt(req.params.id);
    if (!categoryId) {
      return sendError(res, 400, 'ID kategori tidak valid.', 'INVALID_ID');
    }

    const body = req.body || {};
    const cleanName = typeof body.name === 'string' ? body.name.trim() : '';

    if (body.description !== undefined && body.description !== null && typeof body.description !== 'string') {
      return sendError(res, 400, 'Deskripsi kategori harus berupa teks.', 'INVALID_DESCRIPTION');
    }
    const cleanDescription = typeof body.description === 'string' ? body.description.trim() || null : null;

    if (!ALLOWED_CATEGORIES.includes(cleanName)) {
      return sendError(
        res,
        400,
        'Kategori tidak valid. Pilih salah satu dari 6 kategori alat musik StudioBeats.',
        'INVALID_CATEGORY'
      );
    }

    const [target] = await db.query('SELECT id FROM categories WHERE id = ?', [categoryId]);
    if (target.length === 0) {
      return sendError(res, 404, 'Kategori tidak ditemukan.', 'CATEGORY_NOT_FOUND');
    }

    const [duplicate] = await db.query(
      'SELECT id FROM categories WHERE name = ? AND id != ?',
      [cleanName, categoryId]
    );
    if (duplicate.length > 0) {
      return sendError(
        res,
        409,
        `Kategori "${cleanName}" sudah digunakan pada data lain.`,
        'CATEGORY_EXISTS'
      );
    }

    await db.query(
      'UPDATE categories SET name = ?, description = ? WHERE id = ?',
      [cleanName, cleanDescription, categoryId]
    );

    return sendSuccess(res, 200, 'Kategori berhasil diperbarui.');
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return sendError(res, 409, 'Nama kategori sudah digunakan.', 'CATEGORY_EXISTS');
    }
    console.error('Update Category Error:', error);
    return sendError(res, 500, 'Gagal memperbarui kategori.', 'INTERNAL_SERVER_ERROR');
  }
};

// DELETE /api/categories/:id
exports.deleteCategory = async (req, res) => {
  try {
    const categoryId = parseStrictPositiveInt(req.params.id);
    if (!categoryId) {
      return sendError(res, 400, 'ID kategori tidak valid.', 'INVALID_ID');
    }

    const [result] = await db.query('DELETE FROM categories WHERE id = ?', [categoryId]);
    if (result.affectedRows === 0) {
      return sendError(res, 404, 'Kategori tidak ditemukan.', 'CATEGORY_NOT_FOUND');
    }

    return sendSuccess(res, 200, 'Kategori berhasil dihapus.');
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return sendError(
        res,
        409,
        'Kategori tidak dapat dihapus karena masih digunakan oleh data alat musik.',
        'CATEGORY_IN_USE'
      );
    }
    console.error('Delete Category Error:', error);
    return sendError(res, 500, 'Gagal menghapus kategori.', 'INTERNAL_SERVER_ERROR');
  }
};
