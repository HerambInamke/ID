const multer = require('multer');

const ApiError = require('../utils/ApiError');

const notFoundHandler = (req, res, next) => {
  next(new ApiError(404, 'Route not found'));
};

function errorHandler(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: { message: err.message } });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ error: { message: 'Invalid resource id' } });
  }

  if (err.isOperational) {
    return res.status(err.statusCode).json({ error: { message: err.message } });
  }

  console.error(err);

  return res.status(500).json({ error: { message: 'Something went wrong' } });
}

module.exports = { notFoundHandler, errorHandler };
