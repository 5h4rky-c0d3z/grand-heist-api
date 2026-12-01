const { body, param, query } = require('express-validator');
const { pageRules, sortRules } = require('./list.validator');

// Data dictionary: title VARCHAR(80) NOT NULL.
// Trim first, then measure, so three spaces do not pass as a title.
const title = () =>
  body('title')
    .exists().withMessage('title is required')
    .bail()
    .isString().withMessage('title must be text')
    .bail()
    .trim()
    .isLength({ min: 3, max: 80 })
    .withMessage('title must be 3 to 80 characters long');

// Data dictionary: set_id INTEGER (in the URL).
const idParam = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('id must be a positive whole number')
    .bail()
    .toInt(),
];

const createRules = [title()];

// PATCH only has one changeable field, so title stays required.
const updateRules = [...idParam, title()];

// List: paging, allow-listed sort and optional search.
const listRules = [
  ...pageRules,
  ...sortRules(['title', 'created_at', 'set_id']),
  query('q')
    .optional()
    .isString()
    .withMessage('q must be text')
    .bail()
    .trim()
    .isLength({ max: 100 })
    .withMessage('q must be at most 100 characters'),
];

module.exports = { createRules, updateRules, idParam, listRules };
