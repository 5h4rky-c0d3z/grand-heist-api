const questionRepository = require('../repositories/questions.repository');
const questionChoiceRepository = require('../repositories/question-choices.repository');
const questionSetRepository = require('../repositories/question-set.repository');
const { sequelize } = require('../models');
const { notFound, forbidden, conflict, badRequest } = require('../errors/app-error');

// Rule: a missing question is 404.
async function findOrFail(setId, questionId) {
  const question = await questionRepository.findById(questionId);
  if (!question || question.set_id !== setId) {
    throw notFound('QUESTION_NOT_FOUND', `No question has the id ${questionId}.`);
  }
  return question;
}

function isOwner(questionSet, user) {
  return questionSet.host_id === user.user_id;
}

// List questions of a set. Only the owner (or an admin) may see them.
async function list(setId, user) {
  const questionSet = await questionSetRepository.findById(setId);
  if (!questionSet) {
    throw notFound('QUESTION_SET_NOT_FOUND', `No question set has the id ${setId}.`);
  }
  if (!isOwner(questionSet, user) && user.role !== 'ADMIN') {
    throw forbidden('This question set belongs to another host.');
  }
  return questionRepository.findBySetId(setId);
}

// Create a question and its choices in ONE transaction.
// The server assigns positions, ignoring any client-sent position.
async function create(setId, data, user) {
  const questionSet = await questionSetRepository.findById(setId);
  if (!questionSet) {
    throw notFound('QUESTION_SET_NOT_FOUND', `No question set has the id ${setId}.`);
  }
  if (!isOwner(questionSet, user) && user.role !== 'ADMIN') {
    throw forbidden('This question set belongs to another host.');
  }

  // A set already used by a game is frozen.
  const sessions = await questionSetRepository.countSessions(setId);
  if (sessions > 0) {
    throw conflict('QUESTION_SET_FROZEN', 'This question set is used in a game and cannot be changed.');
  }

  assertCorrectChoice(data);
  return sequelize.transaction((transaction) => createWithChoices(setId, data, { transaction }));
}

function assertCorrectChoice(data) {
  const correctCount = data.choices.filter((_, index) => index === data.correct_index).length;
  if (correctCount !== 1) {
    throw badRequest('QUESTION_MUST_HAVE_ONE_CORRECT', 'A question must have exactly one correct choice.');
  }
}

async function createWithChoices(setId, data, options) {
  const question = await questionRepository.create({
    set_id: setId,
    question_text: data.question_text,
    question_type: data.question_type,
    correct_index: data.correct_index,
    time_limit_sec: data.time_limit_sec,
  }, options);
  const choices = data.choices.map((text, index) => ({
    question_id: question.question_id,
    choice_index: index,
    choice_text: text,
  }));
  await questionChoiceRepository.replaceAll(question.question_id, choices, options);
  return { ...question.toJSON(), choices };
}

// Update a question (text, type, correct index, time limit).
async function update(setId, questionId, changes, user) {
  const question = await findOrFail(setId, questionId);
  const questionSet = await questionSetRepository.findById(question.set_id);
  if (!isOwner(questionSet, user) && user.role !== 'ADMIN') {
    throw forbidden('This question set belongs to another host.');
  }

  const sessions = await questionSetRepository.countSessions(questionSet.set_id);
  if (sessions > 0) {
    throw conflict('QUESTION_SET_FROZEN', 'This question set is used in a game and cannot be changed.');
  }

  const choices = await questionChoiceRepository.findByQuestion(questionId);
  if (changes.correct_index !== undefined && !choices.some((choice) => choice.choice_index === changes.correct_index)) {
    throw badRequest('QUESTION_MUST_HAVE_ONE_CORRECT', 'A question must have exactly one correct choice.');
  }
  await questionRepository.update(question, changes);
  return { ...question.get({ plain: true }), choices };
}

// Delete a question and its choices. Only the owner (or an admin).
async function remove(setId, questionId, user) {
  const question = await findOrFail(setId, questionId);
  const questionSet = await questionSetRepository.findById(question.set_id);
  if (!isOwner(questionSet, user) && user.role !== 'ADMIN') {
    throw forbidden('This question set belongs to another host.');
  }

  const sessions = await questionSetRepository.countSessions(questionSet.set_id);
  if (sessions > 0) {
    throw conflict('QUESTION_SET_FROZEN', 'This question set is used in a game and cannot be changed.');
  }

  return questionRepository.remove(question);
}

module.exports = { list, create, assertCorrectChoice, createWithChoices, update, remove, findOrFail };
