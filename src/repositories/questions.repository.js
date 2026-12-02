const { Question, QuestionChoice } = require('../models');
const { findByQuestion } = require('./question-choices.repository');

// IDs give each frozen set a stable question order.
function findBySetId(setId) {
  return Question.findAll({
    where: { set_id: setId },
    include: [{ model: QuestionChoice, as: 'choices' }],
    order: [['question_id', 'ASC'], [{ model: QuestionChoice, as: 'choices' }, 'choice_index', 'ASC']],
  });
}

function countBySet(setId, options = {}) {
  return Question.count({ where: { set_id: setId }, ...options });
}

async function findBySetIdAndPosition(setId, position, options = {}) {
  const question = await Question.findOne({
    where: { set_id: setId },
    order: [['question_id', 'ASC']],
    offset: position - 1,
    ...options,
  });
  if (!question) return null;
  const choices = await findByQuestion(question.question_id, options);
  return { ...question.get({ plain: true }), choices };
}

// A single question by id, or null.
function findById(questionId) {
  return Question.findByPk(questionId);
}

function create(data, options = {}) {
  return Question.create(data, options);
}

function update(question, changes, options = {}) {
  return question.update(changes, options);
}

function remove(question, options = {}) {
  return question.destroy(options);
}

module.exports = { findBySetId, countBySet, findById, create, update, remove, findBySetIdAndPosition };
