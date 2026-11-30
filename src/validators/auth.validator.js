const { body, param } = require('express-validator');

// Data dictionary: school_id CHAR(9), for example 2099-0001.
const schoolId = () =>
  body('school_id')
    .exists().withMessage('school_id is required')
    .bail()
    .isString().withMessage('school_id must be text')
    .bail()
    .trim()
    .matches(/^\d{4}-\d{4}$/)
    .withMessage('school_id must look like 2099-0001');

// Data dictionary: username VARCHAR(30) NOT NULL UNIQUE.
const username = () =>
  body('username')
    .exists().withMessage('username is required')
    .bail()
    .isString().withMessage('username must be text')
    .bail()
    .trim()
    .isLength({ min: 3, max: 30 })
    .withMessage('username must be 3 to 30 characters long')
    .bail()
    .matches(/^[A-Za-z0-9._-]+$/)
    .withMessage('username must contain only letters, numbers, dots, dashes or underscores');

// Data dictionary: full_name VARCHAR(100) NOT NULL.
const fullName = () =>
  body('full_name')
    .exists().withMessage('full_name is required')
    .bail()
    .isString().withMessage('full_name must be text')
    .bail()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('full_name must be 2 to 100 characters long');

// Data dictionary: email VARCHAR(255) NOT NULL UNIQUE.
const email = () =>
  body('email')
    .exists().withMessage('email is required')
    .bail()
    .isString().withMessage('email must be text')
    .bail()
    .trim()
    .isEmail().withMessage('email must be a valid email address')
    .bail()
    .normalizeEmail()
    .isLength({ max: 255 })
    .withMessage('email must be at most 255 characters long');

// Data dictionary: password VARCHAR(60) NOT NULL, 8 to 72 characters,
// at least one letter and one number.
const password = () =>
  body('password')
    .exists().withMessage('password is required')
    .bail()
    .isString().withMessage('password must be text')
    .bail()
    .trim()
    .isLength({ min: 8, max: 72 })
    .withMessage('password must be 8 to 72 characters long')
    .bail()
    .matches(/[A-Za-z]/).withMessage('password must contain at least one letter')
    .bail()
    .matches(/[0-9]/).withMessage('password must contain at least one number');

// register never accepts role: matchedData drops anything not validated,
// so a role sent in the body can never reach the service.
const registerRules = [schoolId(), username(), fullName(), email(), password()];

const loginRules = [
  body('school_id').exists().withMessage('school_id is required').bail().isString().trim(),
  body('password').exists().withMessage('password is required').bail().isString().trim(),
];

// Data dictionary: id INTEGER (in the URL).
const idParam = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('id must be a positive whole number')
    .bail()
    .toInt(),
];

const roleRules = [
  body('role')
    .exists().withMessage('role is required')
    .bail()
    .isString().withMessage('role must be text')
    .bail()
    .trim()
    .toUpperCase()
    .isIn(['PLAYER', 'HOST', 'ADMIN'])
    .withMessage('role must be PLAYER, HOST or ADMIN'),
];

module.exports = { registerRules, loginRules, roleRules, idParam };
