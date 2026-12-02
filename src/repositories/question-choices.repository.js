const { QuestionChoice } = require('../models');

// Replace all choices of a question inside a transaction.
async function replaceAll(questionId, choices, options = {}) {
  await QuestionChoice.destroy({ where: { question_id: questionId }, ...options });
  if (choices.length > 0) {
    return QuestionChoice.bulkCreate(choices, options);
  }
  return [];
}

function findByQuestion(questionId, options = {}) {
  return QuestionChoice.findAll({
    where: { question_id: questionId },
    order: [['choice_index', 'ASC']],
    ...options,
  });
}

module.exports = { replaceAll, findByQuestion };
