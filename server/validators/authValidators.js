const { body } = require('express-validator');

const validate = require('../middleware/validate');

const loginValidator = [
  body('email')
    .trim()
    .isEmail()
    .withMessage('A valid email is required')
    .normalizeEmail(),
  body('password')
    .isString()
    .notEmpty()
    .withMessage('Password is required'),
  validate,
];

module.exports = { loginValidator };
