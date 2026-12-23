const db = require('../config/db');
const { sendSuccess, sendError } = require('../utils/response');

const VALID_STATUSES = ['Pending', 'Dikonfirmasi', 'Selesai', 'Dibatalkan'];
const ACTIVE_STATUSES = ['Pending', 'Dikonfirmasi'];
const ALLOWED_TRANSITIONS = {
  Pending: ['Dikonfirmasi', 'Dibatalkan'],
  Dikonfirmasi: ['Selesai', 'Dibatalkan'],
  Selesai: [],
  Dibatalkan: []
};
const MAX_DURATION_DAYS = 365;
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

function parseDateOnly(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));

  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return trimmed;
}

function getTodayJakarta() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

function formatRentalRow(row) {
  return {
    id: Number(row.id),
    user_id: Number(row.user_id),
    customer_name: row.customer_name || null,
    instrument_id: Number(row.instrument_id),
    instrument_name: row.instrument_name || null,
    category_name: row.category_name || null,
    price_per_day: Number(row.price_per_day || 0),
    rental_date: row.rental_date,
    duration_days: Number(row.duration_days),
    total_price: Number(row.total_price),
    status: row.status
  };
}

// GET /api/rentals?search=
exports.getAllRentals = async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const isAdminUser = req.user.role === 'admin';
    const rawSearch = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';

    const baseSelect = `
      SELECT
        r.id,
        r.user_id,
        u.name AS customer_name,
        r.instrument_id,
        i.name AS instrument_name,
        c.name AS category_name,
        i.price_per_day,
        DATE_FORMAT(r.rental_date, '%Y-%m-%d') AS rental_date,
        r.duration_days,
        r.total_price,
        r.status
      FROM rentals r
      LEFT JOIN users u ON r.user_id = u.id
      LEFT JOIN instruments i ON r.instrument_id = i.id
      LEFT JOIN categories c ON i.category_id = c.id
    `;

    const conditions = [];
    const params = [];

    if (!isAdminUser) {
      conditions.push('r.user_id = ?');
      params.push(userId);
    }

    if (rawSearch) {
      const like = `%${rawSearch}%`;
      if (isAdminUser) {
        conditions.push(
          "(i.name LIKE ? OR c.name LIKE ? OR u.name LIKE ? OR DATE_FORMAT(r.rental_date, '%Y-%m-%d') LIKE ? OR r.status LIKE ?)"
        );
        params.push(like, like, like, like, like);
      } else {
        conditions.push(
          "(i.name LIKE ? OR c.name LIKE ? OR DATE_FORMAT(r.rental_date, '%Y-%m-%d') LIKE ? OR r.status LIKE ?)"
        );
        params.push(like, like, like, like);
      }
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await db.query(`${baseSelect} ${whereClause} ORDER BY r.id DESC`, params);

    return sendSuccess(
      res,
      200,
      'Daftar transaksi penyewaan berhasil diambil.',
      rows.map(formatRentalRow)
    );
  } catch (error) {
    console.error('Get Rentals Error:', error);
    return sendError(res, 500, 'Gagal mengambil data penyewaan alat.', 'INTERNAL_SERVER_ERROR');
  }
};

// POST /api/rentals
exports.createRental = async (req, res) => {
  const body = req.body || {};
  const userId = Number(req.user.id);
  const instrumentId = parseStrictPositiveInt(body.instrument_id);
  const rentalDate = parseDateOnly(body.rental_date);
  const durationDays = parseStrictPositiveInt(body.duration_days);

  if (!instrumentId) {
    return sendError(res, 400, 'ID alat musik tidak valid.', 'INVALID_INSTRUMENT_ID');
  }
  if (!rentalDate) {
    return sendError(
      res,
      400,
      'Format tanggal sewa wajib YYYY-MM-DD dan valid.',
      'INVALID_DATE'
    );
  }
  if (!durationDays || durationDays > MAX_DURATION_DAYS) {
    return sendError(
      res,
      400,
      `Durasi sewa harus berupa bilangan bulat antara 1 sampai ${MAX_DURATION_DAYS} hari.`,
      'INVALID_DURATION'
    );
  }

  const today = getTodayJakarta();
  if (rentalDate < today) {
    return sendError(res, 400, 'Tanggal mulai sewa tidak boleh di masa lalu.', 'PAST_DATE');
  }

  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    const [instRows] = await conn.query(
      'SELECT id, name, price_per_day, stock FROM instruments WHERE id = ? FOR UPDATE',
      [instrumentId]
    );
    if (instRows.length === 0) {
      await conn.rollback();
      return sendError(res, 404, 'Alat musik tidak ditemukan.', 'INSTRUMENT_NOT_FOUND');
    }

    const instrument = instRows[0];
    if (Number(instrument.price_per_day) <= 0) {
      await conn.rollback();
      return sendError(res, 400, 'Tarif alat musik tidak valid.', 'INVALID_INSTRUMENT_PRICE');
    }
    if (Number(instrument.stock) < 1) {
      await conn.rollback();
      return sendError(res, 409, `Stok "${instrument.name}" sedang habis.`, 'OUT_OF_STOCK');
    }

    const totalPrice = Number(instrument.price_per_day) * durationDays;
    if (!Number.isSafeInteger(totalPrice) || totalPrice > MAX_INT_SIGNED) {
      await conn.rollback();
      return sendError(
        res,
        400,
        'Total harga melebihi batas maksimum transaksi.',
        'PRICE_OVERFLOW'
      );
    }

    await conn.query('UPDATE instruments SET stock = stock - 1 WHERE id = ?', [instrumentId]);

    const [result] = await conn.query(
      `INSERT INTO rentals (user_id, instrument_id, rental_date, duration_days, total_price, status)
       VALUES (?, ?, ?, ?, ?, 'Pending')`,
      [userId, instrumentId, rentalDate, durationDays, totalPrice]
    );

    await conn.commit();
    return sendSuccess(res, 201, 'Pengajuan sewa alat musik berhasil dibuat.', {
      id: result.insertId,
      total_price: totalPrice,
      duration_days: durationDays,
      status: 'Pending'
    });
  } catch (error) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (_) {}
    }
    console.error('Create Rental Error:', error);
    return sendError(res, 500, 'Gagal membuat transaksi penyewaan.', 'INTERNAL_SERVER_ERROR');
  } finally {
    if (conn) conn.release();
  }
};

// PUT /api/rentals/:id
exports.updateRental = async (req, res) => {
  const body = req.body || {};
  const rentalId = parseStrictPositiveInt(req.params.id);
  const status = typeof body.status === 'string' ? body.status.trim() : '';
  const userId = Number(req.user.id);
  const isAdminUser = req.user.role === 'admin';

  if (!rentalId) {
    return sendError(res, 400, 'ID transaksi tidak valid.', 'INVALID_ID');
  }
  if (!VALID_STATUSES.includes(status)) {
    return sendError(
      res,
      400,
      `Status tidak valid. Pilihan: ${VALID_STATUSES.join(', ')}.`,
      'INVALID_STATUS'
    );
  }

  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    const [rows] = await conn.query(
      'SELECT id, user_id, instrument_id, status FROM rentals WHERE id = ? FOR UPDATE',
      [rentalId]
    );
    if (rows.length === 0) {
      await conn.rollback();
      return sendError(res, 404, 'Transaksi penyewaan tidak ditemukan.', 'RENTAL_NOT_FOUND');
    }

    const rental = rows[0];
    if (!isAdminUser) {
      if (Number(rental.user_id) !== userId) {
        await conn.rollback();
        return sendError(res, 403, 'Anda tidak memiliki akses ke transaksi ini.', 'FORBIDDEN');
      }
      if (status !== 'Dibatalkan') {
        await conn.rollback();
        return sendError(res, 403, 'Customer hanya dapat membatalkan pesanan.', 'FORBIDDEN');
      }
      if (rental.status !== 'Pending') {
        await conn.rollback();
        return sendError(
          res,
          400,
          'Pesanan hanya dapat dibatalkan saat status masih Pending.',
          'CANNOT_CANCEL'
        );
      }
    }

    if (rental.status === status) {
      await conn.rollback();
      return sendError(res, 400, `Status penyewaan sudah "${status}".`, 'STATUS_UNCHANGED');
    }

    const nextAllowed = ALLOWED_TRANSITIONS[rental.status] || [];
    if (!nextAllowed.includes(status)) {
      await conn.rollback();
      return sendError(
        res,
        400,
        nextAllowed.length === 0
          ? `Transaksi sudah berstatus "${rental.status}" (status akhir) dan tidak dapat diubah lagi.`
          : `Perubahan status dari "${rental.status}" ke "${status}" tidak diperbolehkan.`,
        'INVALID_TRANSITION'
      );
    }

    const wasActive = ACTIVE_STATUSES.includes(rental.status);
    const willBeActive = ACTIVE_STATUSES.includes(status);
    if (wasActive && !willBeActive) {
      await conn.query(
        'UPDATE instruments SET stock = stock + 1 WHERE id = ?',
        [Number(rental.instrument_id)]
      );
    }

    await conn.query('UPDATE rentals SET status = ? WHERE id = ?', [status, rentalId]);
    await conn.commit();

    return sendSuccess(res, 200, `Status penyewaan berhasil diubah menjadi "${status}".`);
  } catch (error) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (_) {}
    }
    console.error('Update Rental Error:', error);
    return sendError(res, 500, 'Gagal memperbarui status penyewaan.', 'INTERNAL_SERVER_ERROR');
  } finally {
    if (conn) conn.release();
  }
};

// DELETE /api/rentals/:id (Admin: semua status; Customer: milik sendiri & status Pending)
exports.deleteRental = async (req, res) => {
  const rentalId = parseStrictPositiveInt(req.params.id);
  if (!rentalId) {
    return sendError(res, 400, 'ID transaksi tidak valid.', 'INVALID_ID');
  }

  const userId = Number(req.user.id);
  const isAdminUser = req.user.role === 'admin';

  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    const [rows] = await conn.query(
      'SELECT id, user_id, instrument_id, status FROM rentals WHERE id = ? FOR UPDATE',
      [rentalId]
    );
    if (rows.length === 0) {
      await conn.rollback();
      return sendError(res, 404, 'Transaksi penyewaan tidak ditemukan.', 'RENTAL_NOT_FOUND');
    }

    const rental = rows[0];
    if (!isAdminUser) {
      if (Number(rental.user_id) !== userId) {
        await conn.rollback();
        return sendError(res, 403, 'Anda tidak memiliki akses untuk menghapus transaksi ini.', 'FORBIDDEN');
      }
      if (rental.status !== 'Pending') {
        await conn.rollback();
        return sendError(
          res,
          400,
          'Customer hanya dapat menghapus pengajuan sewa yang masih berstatus Pending.',
          'CANNOT_DELETE'
        );
      }
    }

    if (ACTIVE_STATUSES.includes(rental.status)) {
      await conn.query(
        'UPDATE instruments SET stock = stock + 1 WHERE id = ?',
        [Number(rental.instrument_id)]
      );
    }

    await conn.query('DELETE FROM rentals WHERE id = ?', [rentalId]);
    await conn.commit();

    return sendSuccess(res, 200, 'Transaksi penyewaan berhasil dihapus.');
  } catch (error) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (_) {}
    }
    console.error('Delete Rental Error:', error);
    return sendError(res, 500, 'Gagal menghapus transaksi penyewaan.', 'INTERNAL_SERVER_ERROR');
  } finally {
    if (conn) conn.release();
  }
};
