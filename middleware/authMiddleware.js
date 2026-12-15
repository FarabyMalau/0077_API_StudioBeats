const jwt = require('jsonwebtoken');

// Verifikasi Access Token dari header Authorization: Bearer <token>
const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Akses ditolak. Token tidak ditemukan.'
    });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(401).json({
        success: false,
        message: 'Token tidak valid atau sudah kedaluwarsa.'
      });
    }
    req.user = decoded; // { id, email, role }
    next();
  });
};

// Otorisasi khusus role Admin
const isAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Akses terlarang. Hanya Admin yang diizinkan.'
    });
  }
  next();
};

module.exports = { verifyToken, isAdmin };