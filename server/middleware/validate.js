const { validationResult } = require('express-validator');

const ApiError = require('../utils/ApiError');

function validate(req, res, next) {
  const errors = validationResult(req);

  if (errors.isEmpty()) {
    return next();
  }

  return next(new ApiError(400, errors.array().map((error) => error.msg).join(', ')));
}

module.exports = validate;
