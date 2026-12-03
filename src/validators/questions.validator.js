const { body, param } = require('express-validator');

// Data dictionary: question_text VARCHAR(500) NOT NULL.
const questionText = (prefix = '') =>
  body(prefix + 'question_text')
    .exists().withMessage('question_text is required')
    .bail()
    .isString().withMessage('question_text must be text')
    .bail()
    .trim()
    .isLength({ min: 1, max: 500 })
    .withMessage('question_text must be 1 to 500 characters long');

// Data dictionary: question_type CHECK (MULTIPLE_CHOICE, TRUE_FALSE).
const questionType = (prefix = '') =>
  body(prefix + 'question_type')
    .exists().withMessage('question_type is required')
    .bail()
    .isString().withMessage('question_type must be text')
    .bail()
    .trim()
    .isIn(['MULTIPLE_CHOICE', 'TRUE_FALSE'])
    .withMessage('question_type must be MULTIPLE_CHOICE or TRUE_FALSE');

// Data dictionary: correct_index SMALLINT CHECK (0..3).
const correctIndex = (prefix = '') =>
  body(prefix + 'correct_index')
    .exists().withMessage('correct_index is required')
    .bail()
    .isInt({ min: 0, max: 3 })
    .withMessage('correct_index must be between 0 and 3')
    .bail()
    .toInt();

// Data dictionary: time_limit_sec SMALLINT > 0, default 20.
const timeLimitSec = (prefix = '') =>
  body(prefix + 'time_limit_sec')
    .optional()
    .isInt({ min: 1, max: 32767 })
    .withMessage('time_limit_sec must be a positive whole number')
    .bail()
    .toInt();

// Data dictionary: choices array of 2 to 4 strings, each VARCHAR(120).
const choices = (prefix = '') =>
  body(prefix + 'choices')
    .exists().withMessage('choices is required')
    .bail()
    .isArray({ min: 2, max: 4 })
    .withMessage('choices must contain 2 to 4 items');

const choiceText = (prefix = '') =>
  body(prefix + 'choices.*')
    .exists().withMessage('choice text is required')
    .bail()
    .isString().withMessage('choice text must be text')
    .bail()
    .trim()
    .isLength({ min: 1, max: 120 })
    .withMessage('choice text must be 1 to 120 characters long');

const questionFields = [questionText, questionType, correctIndex, timeLimitSec, choices, choiceText];
const createRules = questionFields.map((field) => field());
const importRules = questionFields.map((field) => field('questions.*.'));


const updateRules = [
  questionText().optional(),
  questionType().optional(),
  correctIndex().optional(),
  timeLimitSec().optional(),
];

// Data dictionary: set_id INTEGER (in the URL).
const idParam = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('id must be a positive whole number')
    .bail()
    .toInt(),
];

// Data dictionary: question_id INTEGER (in the URL).
const questionIdParam = [
  param('questionId')
    .isInt({ min: 1 })
    .withMessage('questionId must be a positive whole number')
    .bail()
    .toInt(),
];

module.exports = { createRules, importRules, updateRules, idParam, questionIdParam };
