const db = require('../config/db');
const { sendSuccess, sendError } = require('../utils/response');

const VALID_STATUSES = ['Tersedia', 'Penuh', 'Maintenance'];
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

// GET /api/studios?search=
exports.getAllStudios = async (req, res) => {
  try {
    const rawSearch = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
    const like = `%${rawSearch}%`;
    const [rows] = await db.query(
      'SELECT * FROM studios WHERE name LIKE ? OR facilities LIKE ? ORDER BY id DESC',
      [like, like]
    );
    return sendSuccess(res, 200, 'Daftar studio berhasil diambil.', rows);
  } catch (error) {
    console.error('Get Studios Error:', error);
    return sendError(res, 500, 'Gagal mengambil data studio.', 'INTERNAL_SERVER_ERROR');
  }
};

// POST /api/studios
exports.createStudio = async (req, res) => {
  try {
    const body = req.body || {};
    const cleanName = typeof body.name === 'string' ? body.name.trim() : '';
    const price = parseStrictPositiveInt(body.price_per_hour);

    if (body.facilities !== undefined && body.facilities !== null && typeof body.facilities !== 'string') {
      return sendError(res, 400, 'Fasilitas studio harus berupa teks.', 'INVALID_FACILITIES');
    }
    const cleanFacilities = typeof body.facilities === 'string' ? body.facilities.trim() || null : null;

    if (!cleanName || cleanName.length > MAX_NAME_LENGTH) {
      return sendError(
        res,
        400,
        `Nama studio wajib diisi dan maksimal ${MAX_NAME_LENGTH} karakter.`,
        'INVALID_NAME'
      );
    }
    if (!price) {
      return sendError(
        res,
        400,
        'Tarif studio per jam harus berupa bilangan bulat antara 1 sampai 2.147.483.647.',
        'INVALID_PRICE'
      );
    }

    let studioStatus = 'Tersedia';
    if (body.status !== undefined && body.status !== null) {
      const candidate = typeof body.status === 'string' ? body.status.trim() : '';
      if (!VALID_STATUSES.includes(candidate)) {
        return sendError(
          res,
          400,
          `Status studio tidak valid. Pilihan: ${VALID_STATUSES.join(', ')}.`,
          'INVALID_STATUS'
        );
      }
      studioStatus = candidate;
    }

    const [result] = await db.query(
      'INSERT INTO studios (name, price_per_hour, facilities, status) VALUES (?, ?, ?, ?)',
      [cleanName, price, cleanFacilities, studioStatus]
    );

    return sendSuccess(res, 201, 'Studio musik berhasil ditambahkan.', {
      id: result.insertId,
      name: cleanName,
      price_per_hour: price,
      facilities: cleanFacilities,
      status: studioStatus
    });
  } catch (error) {
    console.error('Create Studio Error:', error);
    return sendError(res, 500, 'Gagal menambahkan studio musik.', 'INTERNAL_SERVER_ERROR');
  }
};

// PUT /api/studios/:id
exports.updateStudio = async (req, res) => {
  try {
    const studioId = parseStrictPositiveInt(req.params.id);
    if (!studioId) {
      return sendError(res, 400, 'ID studio tidak valid.', 'INVALID_ID');
    }

    const body = req.body || {};
    const cleanName = typeof body.name === 'string' ? body.name.trim() : '';
    const price = parseStrictPositiveInt(body.price_per_hour);

    if (body.facilities !== undefined && body.facilities !== null && typeof body.facilities !== 'string') {
      return sendError(res, 400, 'Fasilitas studio harus berupa teks.', 'INVALID_FACILITIES');
    }
    const cleanFacilities = typeof body.facilities === 'string' ? body.facilities.trim() || null : null;

    if (!cleanName || cleanName.length > MAX_NAME_LENGTH) {
      return sendError(
        res,
        400,
        `Nama studio wajib diisi dan maksimal ${MAX_NAME_LENGTH} karakter.`,
        'INVALID_NAME'
      );
    }
    if (!price) {
      return sendError(
        res,
        400,
        'Tarif studio per jam harus berupa bilangan bulat antara 1 sampai 2.147.483.647.',
        'INVALID_PRICE'
      );
    }

    let providedStatus = null;
    if (body.status !== undefined && body.status !== null) {
      const candidate = typeof body.status === 'string' ? body.status.trim() : '';
      if (!VALID_STATUSES.includes(candidate)) {
        return sendError(
          res,
          400,
          `Status studio tidak valid. Pilihan: ${VALID_STATUSES.join(', ')}.`,
          'INVALID_STATUS'
        );
      }
      providedStatus = candidate;
    }

    const [existing] = await db.query('SELECT id, status FROM studios WHERE id = ?', [studioId]);
    if (existing.length === 0) {
      return sendError(res, 404, 'Studio musik tidak ditemukan.', 'STUDIO_NOT_FOUND');
    }

    const finalStatus = providedStatus || existing[0].status;
    await db.query(
      'UPDATE studios SET name = ?, price_per_hour = ?, facilities = ?, status = ? WHERE id = ?',
      [cleanName, price, cleanFacilities, finalStatus, studioId]
    );

    return sendSuccess(res, 200, 'Data studio musik berhasil diperbarui.');
  } catch (error) {
    console.error('Update Studio Error:', error);
    return sendError(res, 500, 'Gagal memperbarui studio musik.', 'INTERNAL_SERVER_ERROR');
  }
};

// DELETE /api/studios/:id
exports.deleteStudio = async (req, res) => {
  try {
    const studioId = parseStrictPositiveInt(req.params.id);
    if (!studioId) {
      return sendError(res, 400, 'ID studio tidak valid.', 'INVALID_ID');
    }

    const [result] = await db.query('DELETE FROM studios WHERE id = ?', [studioId]);
    if (result.affectedRows === 0) {
      return sendError(res, 404, 'Studio musik tidak ditemukan.', 'STUDIO_NOT_FOUND');
    }

    return sendSuccess(res, 200, 'Studio musik berhasil dihapus.');
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return sendError(
        res,
        409,
        'Studio musik tidak dapat dihapus karena masih memiliki riwayat booking.',
        'STUDIO_IN_USE'
      );
    }
    console.error('Delete Studio Error:', error);
    return sendError(res, 500, 'Gagal menghapus studio musik.', 'INTERNAL_SERVER_ERROR');
  }
};
