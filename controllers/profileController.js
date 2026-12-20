const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { sendSuccess, sendError } = require('../utils/response');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const generateTokens = (user) => {
  const basePayload = {
    id: Number(user.id),
    email: user.email,
    role: user.role
  };

  const accessToken = jwt.sign(
    { ...basePayload, tokenType: 'access' },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1h' }
  );

  const refreshToken = jwt.sign(
    { ...basePayload, tokenType: 'refresh' },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
  );

  return { accessToken, refreshToken };
};

function secondsToHHMM(totalSec) {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// GET /api/profile
exports.getProfile = async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const isAdmin = req.user.role === 'admin';

    const [userRows] = await db.query(
      'SELECT id, name, email, role FROM users WHERE id = ?',
      [userId]
    );
    if (userRows.length === 0) {
      return sendError(res, 404, 'Akun pengguna tidak ditemukan.', 'USER_NOT_FOUND');
    }

    const user = {
      id: Number(userRows[0].id),
      name: userRows[0].name,
      email: userRows[0].email,
      role: userRows[0].role
    };

    const whereClause = isAdmin ? '' : 'WHERE user_id = ?';
    const params = isAdmin ? [] : [userId];

    // Ringkasan penyewaan alat
    const [rentalSummaryRows] = await db.query(
      `SELECT
         COUNT(*) AS total_rentals,
         COALESCE(SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END), 0) AS pending_rentals,
         COALESCE(SUM(CASE WHEN status IN ('Pending', 'Dikonfirmasi') THEN 1 ELSE 0 END), 0) AS active_rentals,
         COALESCE(SUM(CASE WHEN status = 'Selesai' THEN 1 ELSE 0 END), 0) AS completed_rentals,
         COALESCE(SUM(CASE WHEN status = 'Dibatalkan' THEN 1 ELSE 0 END), 0) AS cancelled_rentals,
         COALESCE(SUM(CASE WHEN status = 'Selesai' THEN total_price ELSE 0 END), 0) AS total_rental_amount
       FROM rentals
       ${whereClause}`,
      params
    );

    // Ringkasan booking studio
    const [bookingSummaryRows] = await db.query(
      `SELECT
         COUNT(*) AS total_bookings,
         COALESCE(SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END), 0) AS pending_bookings,
         COALESCE(SUM(CASE WHEN status IN ('Pending', 'Dikonfirmasi') THEN 1 ELSE 0 END), 0) AS active_bookings,
         COALESCE(SUM(CASE WHEN status = 'Selesai' THEN 1 ELSE 0 END), 0) AS completed_bookings,
         COALESCE(SUM(CASE WHEN status = 'Dibatalkan' THEN 1 ELSE 0 END), 0) AS cancelled_bookings,
         COALESCE(SUM(CASE WHEN status = 'Selesai' THEN total_price ELSE 0 END), 0) AS total_booking_amount
       FROM studio_bookings
       ${whereClause}`,
      params
    );

    const rs = rentalSummaryRows[0];
    const bs = bookingSummaryRows[0];

    const totalRentalAmount = Number(rs.total_rental_amount) || 0;
    const totalBookingAmount = Number(bs.total_booking_amount) || 0;

    let totalCustomers = 0;
    let totalInstruments = 0;
    let totalStudios = 0;

    if (isAdmin) {
      const [[custRow]] = await db.query(
        "SELECT COUNT(*) AS total FROM users WHERE role = 'customer'"
      );
      const [[instRow]] = await db.query('SELECT COUNT(*) AS total FROM instruments');
      const [[studioRow]] = await db.query('SELECT COUNT(*) AS total FROM studios');
      totalCustomers = Number(custRow.total) || 0;
      totalInstruments = Number(instRow.total) || 0;
      totalStudios = Number(studioRow.total) || 0;
    }

    // 5 riwayat sewa alat terbaru (query relasi JOIN)
    const [recentRentals] = await db.query(
      `SELECT
         r.id,
         r.instrument_id,
         i.name AS instrument_name,
         c.name AS category_name,
         ${isAdmin ? 'u.name AS customer_name,' : ''}
         DATE_FORMAT(r.rental_date, '%Y-%m-%d') AS rental_date,
         r.duration_days,
         r.total_price,
         r.status
       FROM rentals r
       INNER JOIN instruments i ON i.id = r.instrument_id
       LEFT JOIN categories c ON c.id = i.category_id
       ${isAdmin ? 'INNER JOIN users u ON u.id = r.user_id' : 'WHERE r.user_id = ?'}
       ORDER BY r.id DESC
       LIMIT 5`,
      params
    );

    // 5 riwayat booking studio terbaru (end_time dihitung dari start_time + duration_hours)
    const [recentBookings] = await db.query(
      `SELECT
         b.id,
         b.studio_id,
         s.name AS studio_name,
         ${isAdmin ? 'u.name AS customer_name,' : ''}
         DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
         TIME_FORMAT(b.start_time, '%H:%i') AS start_time,
         TIME_TO_SEC(b.start_time) AS start_sec,
         b.duration_hours,
         b.total_price,
         b.status
       FROM studio_bookings b
       INNER JOIN studios s ON s.id = b.studio_id
       ${isAdmin ? 'INNER JOIN users u ON u.id = b.user_id' : 'WHERE b.user_id = ?'}
       ORDER BY b.id DESC
       LIMIT 5`,
      params
    );

    return sendSuccess(res, 200, 'Data profil berhasil dimuat.', {
      user,
      scope: isAdmin ? 'admin' : 'customer',
      summary: {
        totalRentals: Number(rs.total_rentals) || 0,
        pendingRentals: Number(rs.pending_rentals) || 0,
        activeRentals: Number(rs.active_rentals) || 0,
        completedRentals: Number(rs.completed_rentals) || 0,
        cancelledRentals: Number(rs.cancelled_rentals) || 0,
        totalRentalAmount,
        totalBookings: Number(bs.total_bookings) || 0,
        pendingBookings: Number(bs.pending_bookings) || 0,
        activeBookings: Number(bs.active_bookings) || 0,
        completedBookings: Number(bs.completed_bookings) || 0,
        cancelledBookings: Number(bs.cancelled_bookings) || 0,
        totalBookingAmount,
        totalCompletedAmount: totalRentalAmount + totalBookingAmount,
        totalCustomers,
        totalInstruments,
        totalStudios
      },
      recentRentals: recentRentals.map((r) => ({
        ...r,
        id: Number(r.id),
        instrument_id: Number(r.instrument_id),
        duration_days: Number(r.duration_days) || 0,
        total_price: Number(r.total_price) || 0
      })),
      recentBookings: recentBookings.map((b) => {
        const startSec = Number(b.start_sec) || 0;
        const durationHours = Number(b.duration_hours) || 0;
        return {
          id: Number(b.id),
          studio_id: Number(b.studio_id),
          studio_name: b.studio_name,
          ...(isAdmin ? { customer_name: b.customer_name || null } : {}),
          booking_date: b.booking_date,
          start_time: b.start_time,
          end_time: secondsToHHMM(startSec + durationHours * 3600),
          duration_hours: durationHours,
          total_price: Number(b.total_price) || 0,
          status: b.status
        };
      })
    });
  } catch (error) {
    console.error('Get Profile Error:', error);
    return sendError(res, 500, 'Gagal memuat data profil.', 'INTERNAL_SERVER_ERROR');
  }
};

// PUT /api/profile
exports.updateProfile = async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const body = req.body || {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';

    if (!name || !email) {
      return sendError(res, 400, 'Nama dan email wajib diisi.', 'VALIDATION_ERROR');
    }
    if (name.length < 2 || name.length > 100) {
      return sendError(res, 400, 'Nama harus antara 2 sampai 100 karakter.', 'VALIDATION_ERROR');
    }
    if (!EMAIL_REGEX.test(email)) {
      return sendError(res, 400, 'Format email tidak valid.', 'INVALID_EMAIL');
    }

    const [existing] = await db.query(
      'SELECT id FROM users WHERE email = ? AND id != ?',
      [email, userId]
    );
    if (existing.length > 0) {
      return sendError(res, 409, 'Email sudah digunakan oleh akun lain.', 'EMAIL_EXISTS');
    }

    // Role sengaja tidak diizinkan diubah melalui endpoint profil
    const [result] = await db.query(
      'UPDATE users SET name = ?, email = ? WHERE id = ?',
      [name, email, userId]
    );
    if (result.affectedRows === 0) {
      return sendError(res, 404, 'Akun pengguna tidak ditemukan.', 'USER_NOT_FOUND');
    }

    const [rows] = await db.query(
      'SELECT id, name, email, role FROM users WHERE id = ?',
      [userId]
    );
    const updatedUser = {
      id: Number(rows[0].id),
      name: rows[0].name,
      email: rows[0].email,
      role: rows[0].role
    };

    // Perbarui token agar klaim email di dalam JWT tetap sinkron
    let tokens = {};
    if (process.env.JWT_SECRET && process.env.JWT_REFRESH_SECRET) {
      tokens = generateTokens(updatedUser);
    }

    return sendSuccess(res, 200, 'Profil berhasil diperbarui.', {
      user: updatedUser,
      ...tokens
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return sendError(res, 409, 'Email sudah digunakan oleh akun lain.', 'EMAIL_EXISTS');
    }
    console.error('Update Profile Error:', error);
    return sendError(res, 500, 'Gagal memperbarui profil.', 'INTERNAL_SERVER_ERROR');
  }
};

// PUT /api/profile/password
exports.changePassword = async (req, res) => {
  try {
    const userId = Number(req.user.id);
    const body = req.body || {};
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!currentPassword || !newPassword) {
      return sendError(
        res,
        400,
        'Password lama dan password baru wajib diisi.',
        'VALIDATION_ERROR'
      );
    }
    if (newPassword.length < 6) {
      return sendError(res, 400, 'Password baru minimal 6 karakter.', 'WEAK_PASSWORD');
    }
    if (currentPassword === newPassword) {
      return sendError(
        res,
        400,
        'Password baru tidak boleh sama dengan password lama.',
        'PASSWORD_UNCHANGED'
      );
    }

    const [rows] = await db.query('SELECT id, password FROM users WHERE id = ?', [userId]);
    if (rows.length === 0) {
      return sendError(res, 404, 'Akun pengguna tidak ditemukan.', 'USER_NOT_FOUND');
    }

    const isMatch = await bcrypt.compare(currentPassword, rows[0].password);
    if (!isMatch) {
      // Gunakan 400 (bukan 401) agar OkHttp TokenAuthenticator tidak memicu refresh token
      return sendError(res, 400, 'Password lama tidak sesuai.', 'INVALID_CURRENT_PASSWORD');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await db.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, userId]);

    return sendSuccess(res, 200, 'Password berhasil diperbarui.');
  } catch (error) {
    console.error('Change Password Error:', error);
    return sendError(res, 500, 'Gagal memperbarui password.', 'INTERNAL_SERVER_ERROR');
  }
};
