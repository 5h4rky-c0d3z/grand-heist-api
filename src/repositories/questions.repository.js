const { Question, QuestionChoice } = require('../models');

// Questions of a set, ordered by position, with choices eagerly loaded.
function findBySetId(setId) {
  return Question.findAll({
    where: { set_id: setId },
    order: [['question_id', 'ASC']],
    include: [{ model: QuestionChoice, as: 'choices' }],
  });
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

module.exports = { findBySetId, findById, create, update, remove };
