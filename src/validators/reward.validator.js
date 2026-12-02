const { body } = require('express-validator');
const { codeParam } = require('./session.validator');

const claimRules = [
  ...codeParam,
  body('use_now').optional().isBoolean({ strict: true }).withMessage('use_now must be boolean'),
  body('option_index').isInt({ min: 1, max: 3 }).withMessage('option_index must be from 1 to 3').toInt(),
  body('offer_id').optional().isInt({ min: 1, max: 2147483647 }).withMessage('offer_id must be a positive integer').toInt(),
];

module.exports = { claimRules };
