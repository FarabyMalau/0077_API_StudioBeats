exports.sendSuccess = (res, statusCode = 200, message = 'Berhasil.', data = undefined) => {
  const payload = {
    success: true,
    message
  };
  if (data !== undefined) {
    payload.data = data;
  }
  return res.status(statusCode).json(payload);
};

exports.sendError = (res, statusCode = 500, message = 'Terjadi kesalahan pada server.', code = undefined) => {
  const payload = {
    success: false,
    message
  };
  if (code) {
    payload.code = code;
  }
  return res.status(statusCode).json(payload);
};
