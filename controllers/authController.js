const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { sendSuccess, sendError } = require('../utils/response');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 100;
const MIN_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_BYTES = 72; // Batas input efektif bcrypt

const sanitizeText = (value) =>
  typeof value === 'string' ? value.replace(/[\u200B-\u200D\uFEFF]/g, '').trim() : '';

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

// POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const body = req.body || {};
    const name = sanitizeText(body.name);
    const email = sanitizeText(body.email).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    if (!name || !email || !password) {
      return sendError(res, 400, 'Nama, email, dan password wajib diisi.', 'VALIDATION_ERROR');
    }

    if (name.length < MIN_NAME_LENGTH || name.length > MAX_NAME_LENGTH) {
      return sendError(
        res,
        400,
        `Nama lengkap harus antara ${MIN_NAME_LENGTH} sampai ${MAX_NAME_LENGTH} karakter.`,
        'INVALID_NAME'
      );
    }

    if (email.length > MAX_EMAIL_LENGTH || !EMAIL_REGEX.test(email)) {
      return sendError(res, 400, 'Format email tidak valid atau terlalu panjang.', 'INVALID_EMAIL');
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      return sendError(res, 400, 'Password minimal 6 karakter.', 'WEAK_PASSWORD');
    }

    if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
      return sendError(res, 400, 'Password maksimal 72 karakter.', 'PASSWORD_TOO_LONG');
    }

    const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return sendError(res, 409, 'Email sudah terdaftar.', 'EMAIL_EXISTS');
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    // Role selalu dipaksa 'customer' untuk mencegah eskalasi hak akses
    const [result] = await db.query(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      [name, email, hashedPassword, 'customer']
    );

    return sendSuccess(res, 201, 'Registrasi berhasil.', {
      id: result.insertId,
      name,
      email,
      role: 'customer'
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return sendError(res, 409, 'Email sudah terdaftar.', 'EMAIL_EXISTS');
    }
    console.error('Register Error:', error);
    return sendError(res, 500, 'Terjadi kesalahan pada server.', 'INTERNAL_SERVER_ERROR');
  }
};

// POST /api/auth/login
exports.login = async (req, res) => {
  try {
    if (!process.env.JWT_SECRET || !process.env.JWT_REFRESH_SECRET) {
      return sendError(res, 500, 'Konfigurasi autentikasi server belum lengkap.', 'SERVER_CONFIG_ERROR');
    }

    const body = req.body || {};
    const email = sanitizeText(body.email).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      return sendError(res, 400, 'Email dan password wajib diisi.', 'VALIDATION_ERROR');
    }

    if (email.length > MAX_EMAIL_LENGTH) {
      return sendError(res, 400, 'Panjang email maksimal 100 karakter.', 'INVALID_EMAIL');
    }

    const [rows] = await db.query(
      'SELECT id, name, email, password, role FROM users WHERE email = ?',
      [email]
    );
    if (rows.length === 0) {
      return sendError(res, 401, 'Email atau password salah.', 'INVALID_CREDENTIALS');
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return sendError(res, 401, 'Email atau password salah.', 'INVALID_CREDENTIALS');
    }

    const { accessToken, refreshToken } = generateTokens(user);

    return sendSuccess(res, 200, 'Login berhasil.', {
      accessToken,
      refreshToken,
      user: {
        id: Number(user.id),
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login Error:', error);
    return sendError(res, 500, 'Terjadi kesalahan pada server.', 'INTERNAL_SERVER_ERROR');
  }
};

// POST /api/auth/refresh
exports.refresh = async (req, res) => {
  try {
    if (!process.env.JWT_SECRET || !process.env.JWT_REFRESH_SECRET) {
      return sendError(res, 500, 'Konfigurasi autentikasi server belum lengkap.', 'SERVER_CONFIG_ERROR');
    }

    const body = req.body || {};
    const refreshToken = sanitizeText(body.refreshToken);

    if (!refreshToken) {
      return sendError(res, 400, 'Refresh token wajib disertakan.', 'REFRESH_TOKEN_MISSING');
    }

    let decoded;
    try {
      decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return sendError(
          res,
          401,
          'Refresh token sudah kedaluwarsa. Silakan login ulang.',
          'REFRESH_TOKEN_EXPIRED'
        );
      }
      return sendError(
        res,
        401,
        'Refresh token tidak valid. Silakan login ulang.',
        'REFRESH_TOKEN_INVALID'
      );
    }

    const userId = Number(decoded.id);
    if (decoded.tokenType !== 'refresh' || !Number.isInteger(userId) || userId <= 0) {
      return sendError(
        res,
        401,
        'Refresh token tidak valid. Silakan login ulang.',
        'REFRESH_TOKEN_INVALID'
      );
    }

    const [rows] = await db.query(
      'SELECT id, name, email, role FROM users WHERE id = ?',
      [userId]
    );
    if (rows.length === 0) {
      return sendError(
        res,
        401,
        'Akun pengguna tidak ditemukan. Silakan login ulang.',
        'USER_NOT_FOUND'
      );
    }

    const user = rows[0];
    const tokens = generateTokens(user);

    return sendSuccess(res, 200, 'Access token berhasil diperbarui.', {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: {
        id: Number(user.id),
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Refresh Token Error:', error);
    return sendError(res, 500, 'Terjadi kesalahan pada server.', 'INTERNAL_SERVER_ERROR');
  }
};
