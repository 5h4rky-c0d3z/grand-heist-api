const { body, param, query } = require('express-validator');

// Data dictionary: join_code CHAR(6), six digits, no leading 0 (in the URL).
const codeParam = [
  param('code')
    .matches(/^[1-9][0-9]{5}$/)
    .withMessage('the join code must be six digits'),
];

// Data dictionary: set_id INTEGER, the question set to play.
const createRules = [
  body('set_id')
    .exists().withMessage('set_id is required')
    .bail()
    .isInt({ min: 1 })
    .withMessage('set_id must be a positive whole number')
    .bail()
    .toInt(),
];

// Data dictionary: status CHECK (waiting, playing, ended).
// status and current_position are each optional, but at least one must be present.
const statusRules = [
  ...codeParam,
  body('status')
    .optional()
    .isString().withMessage('status must be text')
    .bail()
    .trim()
    .isIn(['playing', 'ended'])
    .withMessage('status must be playing or ended'),
  body('current_position')
    .optional()
    .isInt({ min: 1, max: 32767 })
    .withMessage('current_position must be a positive whole number')
    .bail()
    .toInt(),
];

const leaderboardRules = [
  ...codeParam,
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be from 1 to 100').toInt(),
];

module.exports = { codeParam, createRules, statusRules, leaderboardRules };
