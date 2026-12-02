const { body } = require('express-validator');
const { codeParam } = require('./session.validator');

const answerRules = [
  ...codeParam,
  body('question_id').isInt({ min: 1, max: 2147483647 })
    .withMessage('question_id must be a positive integer').toInt(),
  body(['choice_id', 'choice_index']).optional().isInt({ min: 0, max: 3 })
    .withMessage('Choice must be an index from 0 to 3').toInt(),
  body('choice_id').custom((value, { req }) => {
    const legacy = req.body.choice_index;
    if ((value === undefined && legacy === undefined)
      || (value !== undefined && legacy !== undefined && value !== legacy)) {
      throw new Error('Send choice_id or a matching choice_index.');
    }
    return true;
  }),
];

module.exports = { answerRules };
