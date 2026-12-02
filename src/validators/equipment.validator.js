const { body, param } = require('express-validator');
const { codeParam } = require('./session.validator');
const { claimRules } = require('./reward.validator');

const slot = (validation) => validation.isInt({ min: 1, max: 3 }).withMessage('slot must be from 1 to 3').toInt();
const id = (field) => body(field).isInt({ min: 1, max: 2147483647 })
  .withMessage(`${field} must be a positive integer`).toInt();

const sellRules = [
  ...codeParam,
  slot(body('slot').optional()),
  id('offer_id').optional(),
  body('option_index').optional().isInt({ min: 1, max: 3 }).withMessage('option_index must be from 1 to 3').toInt(),
  body('slot').custom((value, { req }) => {
    if (Number(value !== undefined) + Number(req.body.option_index !== undefined) !== 1
      || (value !== undefined && req.body.offer_id !== undefined)) {
      throw new Error('Send either slot or a reward option_index with its optional offer_id.');
    }
    return true;
  }),
];

module.exports = {
  useRules: [...codeParam, slot(param('slot'))],
  sellRules,
  swapRules: [...claimRules, slot(body('slot'))],
  purchaseRules: [...codeParam, id('listing_id')],
  attackRules: [...codeParam, id('target_player_id')],
};
