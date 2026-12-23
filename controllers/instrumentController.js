const db = require('../config/db');
const { sendSuccess, sendError } = require('../utils/response');

const MAX_NAME_LENGTH = 100;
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

function parseStrictNonNegativeInt(value) {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 0 && value <= MAX_INT_SIGNED ? value : null;
  }
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const num = Number(value.trim());
    return Number.isSafeInteger(num) && num >= 0 && num <= MAX_INT_SIGNED ? num : null;
  }
  return null;
}

// GET /api/instruments?search=
exports.getAllInstruments = async (req, res) => {
  try {
    const rawSearch = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
    const like = `%${rawSearch}%`;
    const [rows] = await db.query(
      `SELECT i.*, c.name AS category_name
       FROM instruments i
       LEFT JOIN categories c ON i.category_id = c.id
       WHERE i.name LIKE ? OR c.name LIKE ? OR i.description LIKE ?
       ORDER BY i.id DESC`,
      [like, like, like]
    );
    return sendSuccess(res, 200, 'Daftar alat musik berhasil diambil.', rows);
  } catch (error) {
    console.error('Get Instruments Error:', error);
    return sendError(res, 500, 'Gagal mengambil data alat musik.', 'INTERNAL_SERVER_ERROR');
  }
};

// POST /api/instruments
exports.createInstrument = async (req, res) => {
  try {
    const body = req.body || {};
    const categoryId = parseStrictPositiveInt(body.category_id);
    const cleanName = typeof body.name === 'string' ? body.name.trim() : '';
    const price = parseStrictPositiveInt(body.price_per_day);
    const unitStock = body.stock === undefined || body.stock === null
      ? 1
      : parseStrictNonNegativeInt(body.stock);

    if (body.description !== undefined && body.description !== null && typeof body.description !== 'string') {
      return sendError(res, 400, 'Deskripsi alat musik harus berupa teks.', 'INVALID_DESCRIPTION');
    }
    const cleanDescription = typeof body.description === 'string' ? body.description.trim() || null : null;

    if (!categoryId) {
      return sendError(res, 400, 'ID kategori tidak valid.', 'INVALID_CATEGORY_ID');
    }
    if (!cleanName || cleanName.length > MAX_NAME_LENGTH) {
      return sendError(
        res,
        400,
        `Nama alat musik wajib diisi dan maksimal ${MAX_NAME_LENGTH} karakter.`,
        'INVALID_NAME'
      );
    }
    if (!price) {
      return sendError(
        res,
        400,
        'Tarif sewa per hari harus berupa bilangan bulat antara 1 sampai 2.147.483.647.',
        'INVALID_PRICE'
      );
    }
    if (unitStock === null) {
      return sendError(
        res,
        400,
        'Stok unit harus berupa bilangan bulat minimal 0.',
        'INVALID_STOCK'
      );
    }

    const [catRows] = await db.query('SELECT id FROM categories WHERE id = ?', [categoryId]);
    if (catRows.length === 0) {
      return sendError(res, 404, 'Kategori yang dipilih tidak ditemukan.', 'CATEGORY_NOT_FOUND');
    }

    const [result] = await db.query(
      'INSERT INTO instruments (category_id, name, price_per_day, stock, description) VALUES (?, ?, ?, ?, ?)',
      [categoryId, cleanName, price, unitStock, cleanDescription]
    );

    return sendSuccess(res, 201, 'Alat musik berhasil ditambahkan.', {
      id: result.insertId,
      category_id: categoryId,
      name: cleanName,
      price_per_day: price,
      stock: unitStock,
      description: cleanDescription
    });
  } catch (error) {
    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
      return sendError(res, 404, 'Kategori yang dipilih tidak ditemukan.', 'CATEGORY_NOT_FOUND');
    }
    console.error('Create Instrument Error:', error);
    return sendError(res, 500, 'Gagal menambahkan alat musik.', 'INTERNAL_SERVER_ERROR');
  }
};

// PUT /api/instruments/:id
exports.updateInstrument = async (req, res) => {
  try {
    const instrumentId = parseStrictPositiveInt(req.params.id);
    if (!instrumentId) {
      return sendError(res, 400, 'ID alat musik tidak valid.', 'INVALID_ID');
    }

    const body = req.body || {};
    const categoryId = parseStrictPositiveInt(body.category_id);
    const cleanName = typeof body.name === 'string' ? body.name.trim() : '';
    const price = parseStrictPositiveInt(body.price_per_day);
    const unitStock = body.stock === undefined || body.stock === null
      ? 1
      : parseStrictNonNegativeInt(body.stock);

    if (body.description !== undefined && body.description !== null && typeof body.description !== 'string') {
      return sendError(res, 400, 'Deskripsi alat musik harus berupa teks.', 'INVALID_DESCRIPTION');
    }
    const cleanDescription = typeof body.description === 'string' ? body.description.trim() || null : null;

    if (!categoryId) {
      return sendError(res, 400, 'ID kategori tidak valid.', 'INVALID_CATEGORY_ID');
    }
    if (!cleanName || cleanName.length > MAX_NAME_LENGTH) {
      return sendError(
        res,
        400,
        `Nama alat musik wajib diisi dan maksimal ${MAX_NAME_LENGTH} karakter.`,
        'INVALID_NAME'
      );
    }
    if (!price) {
      return sendError(
        res,
        400,
        'Tarif sewa per hari harus berupa bilangan bulat antara 1 sampai 2.147.483.647.',
        'INVALID_PRICE'
      );
    }
    if (unitStock === null) {
      return sendError(
        res,
        400,
        'Stok unit harus berupa bilangan bulat minimal 0.',
        'INVALID_STOCK'
      );
    }

    const [instRows] = await db.query('SELECT id FROM instruments WHERE id = ?', [instrumentId]);
    if (instRows.length === 0) {
      return sendError(res, 404, 'Alat musik tidak ditemukan.', 'INSTRUMENT_NOT_FOUND');
    }

    const [catRows] = await db.query('SELECT id FROM categories WHERE id = ?', [categoryId]);
    if (catRows.length === 0) {
      return sendError(res, 404, 'Kategori yang dipilih tidak ditemukan.', 'CATEGORY_NOT_FOUND');
    }

    await db.query(
      'UPDATE instruments SET category_id = ?, name = ?, price_per_day = ?, stock = ?, description = ? WHERE id = ?',
      [categoryId, cleanName, price, unitStock, cleanDescription, instrumentId]
    );

    return sendSuccess(res, 200, 'Data alat musik berhasil diperbarui.');
  } catch (error) {
    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
      return sendError(res, 404, 'Kategori yang dipilih tidak ditemukan.', 'CATEGORY_NOT_FOUND');
    }
    console.error('Update Instrument Error:', error);
    return sendError(res, 500, 'Gagal memperbarui alat musik.', 'INTERNAL_SERVER_ERROR');
  }
};

// DELETE /api/instruments/:id
exports.deleteInstrument = async (req, res) => {
  try {
    const instrumentId = parseStrictPositiveInt(req.params.id);
    if (!instrumentId) {
      return sendError(res, 400, 'ID alat musik tidak valid.', 'INVALID_ID');
    }

    const [result] = await db.query('DELETE FROM instruments WHERE id = ?', [instrumentId]);
    if (result.affectedRows === 0) {
      return sendError(res, 404, 'Alat musik tidak ditemukan.', 'INSTRUMENT_NOT_FOUND');
    }

    return sendSuccess(res, 200, 'Alat musik berhasil dihapus.');
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return sendError(
        res,
        409,
        'Alat musik tidak dapat dihapus karena masih memiliki riwayat transaksi penyewaan.',
        'INSTRUMENT_IN_USE'
      );
    }
    console.error('Delete Instrument Error:', error);
    return sendError(res, 500, 'Gagal menghapus alat musik.', 'INTERNAL_SERVER_ERROR');
  }
};
