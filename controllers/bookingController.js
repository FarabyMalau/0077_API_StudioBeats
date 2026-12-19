const db = require('../config/db');

const VALID_STATUSES = ['Pending', 'Dikonfirmasi', 'Selesai', 'Dibatalkan'];
const ALLOWED_TRANSITIONS = {
  Pending: ['Dikonfirmasi', 'Dibatalkan'],
  Dikonfirmasi: ['Selesai', 'Dibatalkan'],
  Selesai: [],
  Dibatalkan: []
};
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

function parseHourTime(value) {
  if (typeof value !== 'string') return null;
  const match = /^([01]\d|2[0-3]):00(:00)?$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  return {
    hour,
    startSec: hour * 3600,
    sqlTime: `${match[1]}:00:00`,
    displayTime: `${match[1]}:00`
  };
}

function secondsToHHMM(totalSec) {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getNowJakarta() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hour12: false
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value])
  );
  const hour = parts.hour === '24' ? 0 : Number(parts.hour);
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour
  };
}

function formatBookingRow(row) {
  const startSec = Number(row.start_sec);
  const durationHours = Number(row.duration_hours);
  return {
    id: Number(row.id),
    user_id: Number(row.user_id),
    customer_name: row.customer_name || null,
    studio_id: Number(row.studio_id),
    studio_name: row.studio_name || null,
    price_per_hour: Number(row.price_per_hour || 0),
    booking_date: row.booking_date,
    start_time: row.start_time,
    end_time: secondsToHHMM(startSec + durationHours * 3600),
    duration_hours: durationHours,
    total_price: Number(row.total_price),
    status: row.status
  };
}

// GET /api/bookings?search=
exports.getAllBookings = async (req, res) => {
  try {
    const userId = req.user.id;
    const isAdminUser = req.user.role === 'admin';
    const rawSearch = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const baseSelect = `
      SELECT
        b.id,
        b.user_id,
        u.name AS customer_name,
        b.studio_id,
        s.name AS studio_name,
        s.price_per_hour,
        DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
        TIME_FORMAT(b.start_time, '%H:%i') AS start_time,
        TIME_TO_SEC(b.start_time) AS start_sec,
        b.duration_hours,
        b.total_price,
        b.status
      FROM studio_bookings b
      LEFT JOIN users u ON b.user_id = u.id
      LEFT JOIN studios s ON b.studio_id = s.id
    `;

    const conditions = [];
    const params = [];

    if (!isAdminUser) {
      conditions.push('b.user_id = ?');
      params.push(userId);
    }

    if (rawSearch) {
      const like = `%${rawSearch}%`;
      if (isAdminUser) {
        conditions.push(
          "(s.name LIKE ? OR u.name LIKE ? OR DATE_FORMAT(b.booking_date, '%Y-%m-%d') LIKE ? OR b.status LIKE ?)"
        );
        params.push(like, like, like, like);
      } else {
        conditions.push(
          "(s.name LIKE ? OR DATE_FORMAT(b.booking_date, '%Y-%m-%d') LIKE ? OR b.status LIKE ?)"
        );
        params.push(like, like, like);
      }
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await db.query(`${baseSelect} ${whereClause} ORDER BY b.id DESC`, params);

    return res.status(200).json({
      success: true,
      message: 'Daftar booking studio berhasil diambil.',
      data: rows.map(formatBookingRow)
    });
  } catch (error) {
    console.error('Get Bookings Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data booking studio.'
    });
  }
};

// POST /api/bookings
exports.createBooking = async (req, res) => {
  const body = req.body || {};
  const userId = req.user.id;
  const studioId = parseStrictPositiveInt(body.studio_id);
  const bookingDate = parseDateOnly(body.booking_date);
  const startTime = parseHourTime(body.start_time);
  const durationHours = parseStrictPositiveInt(body.duration_hours);

  if (!studioId) {
    return res.status(400).json({ success: false, message: 'ID studio tidak valid.' });
  }
  if (!bookingDate) {
    return res.status(400).json({
      success: false,
      message: 'Format tanggal booking wajib YYYY-MM-DD dan valid.'
    });
  }
  if (!startTime) {
    return res.status(400).json({
      success: false,
      message: 'Jam mulai wajib berformat jam bulat HH:00 (contoh: 09:00 atau 14:00).'
    });
  }
  if (!durationHours || startTime.hour + durationHours > 24) {
    return res.status(400).json({
      success: false,
      message: 'Durasi jam minimal 1 dan tidak boleh melewati jam 24:00 di hari yang sama.'
    });
  }

  const nowJakarta = getNowJakarta();
  if (bookingDate < nowJakarta.date) {
    return res.status(400).json({
      success: false,
      message: 'Tanggal booking tidak boleh di masa lalu.'
    });
  }
  if (bookingDate === nowJakarta.date && startTime.hour <= nowJakarta.hour) {
    return res.status(400).json({
      success: false,
      message: 'Jam mulai untuk hari ini harus lebih besar dari jam sekarang.'
    });
  }

  const newStartSec = startTime.startSec;
  const newEndSec = newStartSec + durationHours * 3600;
  const displayEnd = secondsToHHMM(newEndSec);

  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    // Mengunci baris studio lebih dulu mencegah race condition booking bersamaan
    const [studioRows] = await conn.query(
      'SELECT id, name, price_per_hour, status FROM studios WHERE id = ? FOR UPDATE',
      [studioId]
    );
    if (studioRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Studio musik tidak ditemukan.' });
    }

    const studio = studioRows[0];
    if (Number(studio.price_per_hour) <= 0) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: 'Tarif studio tidak valid.'
      });
    }
    if (studio.status !== 'Tersedia') {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: `Studio "${studio.name}" sedang ${studio.status} dan tidak dapat dipesan.`
      });
    }

    const [conflicts] = await conn.query(
      `SELECT id FROM studio_bookings
       WHERE studio_id = ?
         AND booking_date = ?
         AND status IN ('Pending', 'Dikonfirmasi')
         AND TIME_TO_SEC(start_time) < ?
         AND (TIME_TO_SEC(start_time) + duration_hours * 3600) > ?
       FOR UPDATE`,
      [studioId, bookingDate, newEndSec, newStartSec]
    );
    if (conflicts.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: `Jadwal ${studio.name} pada ${bookingDate} (${startTime.displayTime}-${displayEnd}) sudah terisi.`
      });
    }

    const totalPrice = Number(studio.price_per_hour) * durationHours;
    if (!Number.isSafeInteger(totalPrice) || totalPrice > MAX_INT_SIGNED) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: 'Total harga melebihi batas maksimum transaksi.'
      });
    }

    const [result] = await conn.query(
      `INSERT INTO studio_bookings (user_id, studio_id, booking_date, start_time, duration_hours, total_price, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Pending')`,
      [userId, studioId, bookingDate, startTime.sqlTime, durationHours, totalPrice]
    );

    await conn.commit();
    return res.status(201).json({
      success: true,
      message: 'Booking studio berhasil dibuat.',
      data: {
        id: result.insertId,
        total_price: totalPrice,
        duration_hours: durationHours,
        end_time: displayEnd,
        status: 'Pending'
      }
    });
  } catch (error) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (_) {}
    }
    console.error('Create Booking Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal membuat booking studio.'
    });
  } finally {
    if (conn) conn.release();
  }
};

// PUT /api/bookings/:id
exports.updateBooking = async (req, res) => {
  const body = req.body || {};
  const bookingId = parseStrictPositiveInt(req.params.id);
  const status = typeof body.status === 'string' ? body.status.trim() : '';
  const userId = req.user.id;
  const isAdminUser = req.user.role === 'admin';

  if (!bookingId) {
    return res.status(400).json({ success: false, message: 'ID booking tidak valid.' });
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
      'SELECT id, user_id, studio_id, status FROM studio_bookings WHERE id = ? FOR UPDATE',
      [bookingId]
    );
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Data booking studio tidak ditemukan.' });
    }

    const booking = rows[0];
    if (!isAdminUser) {
      if (Number(booking.user_id) !== Number(userId)) {
        await conn.rollback();
        return res.status(403).json({
          success: false,
          message: 'Anda tidak memiliki akses ke booking ini.'
        });
      }
      if (status !== 'Dibatalkan') {
        await conn.rollback();
        return res.status(403).json({
          success: false,
          message: 'Customer hanya dapat membatalkan booking.'
        });
      }
      if (booking.status !== 'Pending') {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: 'Booking hanya dapat dibatalkan saat status masih Pending.'
        });
      }
    }

    if (booking.status === status) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: `Status booking sudah "${status}".`
      });
    }

    const nextAllowed = ALLOWED_TRANSITIONS[booking.status] || [];
    if (!nextAllowed.includes(status)) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message:
          nextAllowed.length === 0
            ? `Booking sudah berstatus "${booking.status}" (status akhir) dan tidak dapat diubah lagi.`
            : `Perubahan status dari "${booking.status}" ke "${status}" tidak diperbolehkan.`
      });
    }

    await conn.query('UPDATE studio_bookings SET status = ? WHERE id = ?', [status, bookingId]);
    await conn.commit();

    return res.status(200).json({
      success: true,
      message: `Status booking berhasil diubah menjadi "${status}".`
    });
  } catch (error) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (_) {}
    }
    console.error('Update Booking Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui status booking studio.'
    });
  } finally {
    if (conn) conn.release();
  }
};

// DELETE /api/bookings/:id (Admin only)
exports.deleteBooking = async (req, res) => {
  const bookingId = parseStrictPositiveInt(req.params.id);
  if (!bookingId) {
    return res.status(400).json({ success: false, message: 'ID booking tidak valid.' });
  }

  try {
    const [result] = await db.query('DELETE FROM studio_bookings WHERE id = ?', [bookingId]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Data booking studio tidak ditemukan.' });
    }
    return res.status(200).json({
      success: true,
      message: 'Data booking studio berhasil dihapus.'
    });
  } catch (error) {
    console.error('Delete Booking Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal menghapus data booking studio.'
    });
  }
};
