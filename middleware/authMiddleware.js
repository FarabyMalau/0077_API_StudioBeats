const jwt = require('jsonwebtoken');
const { sendError } = require('../utils/response');

function extractBearerToken(authHeader) {
  if (typeof authHeader !== 'string') return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match) return null;
  const token = match[1].trim();
  return token.length > 0 ? token : null;
}

// Verifikasi Access Token dari header Authorization: Bearer <token>
const verifyToken = (req, res, next) => {
  if (!process.env.JWT_SECRET) {
    return sendError(res, 500, 'Konfigurasi autentikasi server belum lengkap.', 'SERVER_CONFIG_ERROR');
  }

  const token = extractBearerToken(req.headers['authorization']);
  if (!token) {
    return sendError(res, 401, 'Akses ditolak. Token tidak ditemukan.', 'TOKEN_MISSING');
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.tokenType !== 'access' || !decoded.id || !decoded.role) {
      return sendError(res, 401, 'Token tidak valid untuk akses ini.', 'TOKEN_INVALID');
    }

    req.user = {
      id: Number(decoded.id),
      email: decoded.email,
      role: decoded.role
    };
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return sendError(res, 401, 'Access token sudah kedaluwarsa.', 'TOKEN_EXPIRED');
    }
    return sendError(res, 401, 'Token tidak valid.', 'TOKEN_INVALID');
  }
};

// Otorisasi khusus role Admin
const isAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return sendError(res, 403, 'Akses terlarang. Hanya Admin yang diizinkan.', 'FORBIDDEN');
  }
  return next();
};

module.exports = { verifyToken, isAdmin };
