const db = require('../config/db');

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
    return Number.isInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const num = Number(value.trim());
    return Number.isSafeInteger(num) && num > 0 ? num : null;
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
    const userId = req.user.id;
    const isAdminUser = req.user.role === 'admin';
    const rawSearch = typeof req.query.search === 'string' ? req.query.search.trim() : '';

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

    return res.status(200).json({
      success: true,
      message: 'Daftar transaksi penyewaan berhasil diambil.',
      data: rows.map(formatRentalRow)
    });
  } catch (error) {
    console.error('Get Rentals Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data penyewaan alat.'
    });
  }
};

// POST /api/rentals
exports.createRental = async (req, res) => {
  const body = req.body || {};
  const userId = req.user.id;
  const instrumentId = parseStrictPositiveInt(body.instrument_id);
  const rentalDate = parseDateOnly(body.rental_date);
  const durationDays = parseStrictPositiveInt(body.duration_days);

  if (!instrumentId) {
    return res.status(400).json({ success: false, message: 'ID alat musik tidak valid.' });
  }
  if (!rentalDate) {
    return res.status(400).json({
      success: false,
      message: 'Format tanggal sewa wajib YYYY-MM-DD dan valid.'
    });
  }
  if (!durationDays || durationDays > MAX_DURATION_DAYS) {
    return res.status(400).json({
      success: false,
      message: `Durasi sewa harus berupa bilangan bulat antara 1 sampai ${MAX_DURATION_DAYS} hari.`
    });
  }

  const today = getTodayJakarta();
  if (rentalDate < today) {
    return res.status(400).json({
      success: false,
      message: 'Tanggal mulai sewa tidak boleh di masa lalu.'
    });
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
      return res.status(404).json({ success: false, message: 'Alat musik tidak ditemukan.' });
    }

    const instrument = instRows[0];
    if (Number(instrument.price_per_day) <= 0) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: 'Tarif alat musik tidak valid.'
      });
    }
    if (Number(instrument.stock) < 1) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: `Stok "${instrument.name}" sedang habis.`
      });
    }

    const totalPrice = Number(instrument.price_per_day) * durationDays;
    if (!Number.isSafeInteger(totalPrice) || totalPrice > MAX_INT_SIGNED) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: 'Total harga melebihi batas maksimum transaksi.'
      });
    }

    await conn.query('UPDATE instruments SET stock = stock - 1 WHERE id = ?', [instrumentId]);

    const [result] = await conn.query(
      `INSERT INTO rentals (user_id, instrument_id, rental_date, duration_days, total_price, status)
       VALUES (?, ?, ?, ?, ?, 'Pending')`,
      [userId, instrumentId, rentalDate, durationDays, totalPrice]
    );

    await conn.commit();
    return res.status(201).json({
      success: true,
      message: 'Pengajuan sewa alat musik berhasil dibuat.',
      data: {
        id: result.insertId,
        total_price: totalPrice,
        duration_days: durationDays,
        status: 'Pending'
      }
    });
  } catch (error) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (_) {}
    }
    console.error('Create Rental Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal membuat transaksi penyewaan.'
    });
  } finally {
    if (conn) conn.release();
  }
};

// PUT /api/rentals/:id
exports.updateRental = async (req, res) => {
  const body = req.body || {};
  const rentalId = parseStrictPositiveInt(req.params.id);
  const status = typeof body.status === 'string' ? body.status.trim() : '';
  const userId = req.user.id;
  const isAdminUser = req.user.role === 'admin';

  if (!rentalId) {
    return res.status(400).json({ success: false, message: 'ID transaksi tidak valid.' });
  }
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({
      success: false,
      message: `Status tidak valid. Pilihan: ${VALID_STATUSES.join(', ')}.`
    });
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
      return res.status(404).json({ success: false, message: 'Transaksi penyewaan tidak ditemukan.' });
    }

    const rental = rows[0];
    if (!isAdminUser) {
      if (Number(rental.user_id) !== Number(userId)) {
        await conn.rollback();
        return res.status(403).json({
          success: false,
          message: 'Anda tidak memiliki akses ke transaksi ini.'
        });
      }
      if (status !== 'Dibatalkan') {
        await conn.rollback();
        return res.status(403).json({
          success: false,
          message: 'Customer hanya dapat membatalkan pesanan.'
        });
      }
      if (rental.status !== 'Pending') {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: 'Pesanan hanya dapat dibatalkan saat status masih Pending.'
        });
      }
    }

    if (rental.status === status) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: `Status penyewaan sudah "${status}".`
      });
    }

    const nextAllowed = ALLOWED_TRANSITIONS[rental.status] || [];
    if (!nextAllowed.includes(status)) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message:
          nextAllowed.length === 0
            ? `Transaksi sudah berstatus "${rental.status}" (status akhir) dan tidak dapat diubah lagi.`
            : `Perubahan status dari "${rental.status}" ke "${status}" tidak diperbolehkan.`
      });
    }

    // Kembalikan stok 1 unit tepat satu kali saat keluar dari status aktif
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

    return res.status(200).json({
      success: true,
      message: `Status penyewaan berhasil diubah menjadi "${status}".`
    });
  } catch (error) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (_) {}
    }
    console.error('Update Rental Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui status penyewaan.'
    });
  } finally {
    if (conn) conn.release();
  }
};

// DELETE /api/rentals/:id (Admin only)
exports.deleteRental = async (req, res) => {
  const rentalId = parseStrictPositiveInt(req.params.id);
  if (!rentalId) {
    return res.status(400).json({ success: false, message: 'ID transaksi tidak valid.' });
  }

  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    const [rows] = await conn.query(
      'SELECT id, instrument_id, status FROM rentals WHERE id = ? FOR UPDATE',
      [rentalId]
    );
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Transaksi penyewaan tidak ditemukan.' });
    }

    const rental = rows[0];
    if (ACTIVE_STATUSES.includes(rental.status)) {
      await conn.query(
        'UPDATE instruments SET stock = stock + 1 WHERE id = ?',
        [Number(rental.instrument_id)]
      );
    }

    await conn.query('DELETE FROM rentals WHERE id = ?', [rentalId]);
    await conn.commit();

    return res.status(200).json({
      success: true,
      message: 'Transaksi penyewaan berhasil dihapus.'
    });
  } catch (error) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (_) {}
    }
    console.error('Delete Rental Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal menghapus transaksi penyewaan.'
    });
  } finally {
    if (conn) conn.release();
  }
};
