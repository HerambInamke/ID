const { body } = require('express-validator');

const { CLAIM_STATUSES } = require('../constants');
const validate = require('../middleware/validate');

const createClaimValidator = [
  body('name')
    .trim()
    .isString()
    .notEmpty()
    .withMessage('Name is required'),
  body('email')
    .trim()
    .isEmail()
    .withMessage('A valid email is required')
    .normalizeEmail(),
  body('claimAmount')
    .isFloat({ gt: 0 })
    .withMessage('Claim amount must be greater than zero')
    .toFloat(),
  body('category')
    .optional()
    .trim()
    .isString(),
  body('description')
    .trim()
    .isString()
    .notEmpty()
    .withMessage('Description is required'),
  validate,
];

const updateClaimValidator = [
  body('status')
    .optional()
    .isIn(CLAIM_STATUSES)
    .withMessage('Status is invalid'),
  body('approvedAmount')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Approved amount must be non-negative')
    .toFloat(),
  body('insurerComments')
    .optional()
    .isString()
    .withMessage('Insurer comments must be text')
    .trim(),
  validate,
];

module.exports = { createClaimValidator, updateClaimValidator };
