const questionSetRepository = require('../repositories/question-set.repository');
const questionService = require('./questions.service');
const { Question, QuestionChoice, sequelize } = require('../models');
const { notFound, forbidden, conflict } = require('../errors/app-error');

// Rule: a missing set is 404.
async function findOrFail(id, options = {}) {
  const questionSet = await questionSetRepository.findById(id, options);
  if (!questionSet) {
    throw notFound(
      'QUESTION_SET_NOT_FOUND',
      `No question set has the id ${id}.`
    );
  }
  return questionSet;
}

function isOwner(questionSet, user) {
  return questionSet.host_id === user.user_id;
}

// Rule: only the owner (or an admin) may read, change or delete a set.
async function findOwnedOrFail(id, user, options = {}) {
  const questionSet = await findOrFail(id, options);
  if (!isOwner(questionSet, user) && user.role !== 'ADMIN') {
    throw forbidden('This question set belongs to another host.');
  }
  return questionSet;
}

// A host sees their own sets. The admin sees every set.
// Paged, filtered and allow-listed sorted, returned as { rows, count }.
function list(userId, { page, limit, sort, q } = {}) {
  return questionSetRepository.findAllByHost(userId, { page, limit, sort, q });
}

function findAll({ page, limit, sort, q } = {}) {
  return questionSetRepository.findAll({ page, limit, sort, q });
}

function get(id, user, includeQuestions = false) {
  const options = includeQuestions
    ? {
        include: [
          {
            model: Question,
            as: 'questions',
            include: [{ model: QuestionChoice, as: 'choices' }],
            order: [['question_id', 'ASC']],
          },
        ],
      }
    : {};
  return findOwnedOrFail(id, user, options);
}

// Rule: the owner is the caller. A client never chooses it.
async function create(data, user) {
  const values = { title: data.title, host_id: user.user_id };
  if (data.questions === undefined) return questionSetRepository.create(values);

  data.questions.forEach(questionService.assertCorrectChoice);
  return sequelize.transaction(async (transaction) => {
    const set = await questionSetRepository.create(values, { transaction });
    const questions = [];
    for (const question of data.questions) {
      questions.push(await questionService.createWithChoices(set.set_id, question, { transaction }));
    }
    return { ...set.toJSON(), questions };
  });
}

async function exportDeck(id, user) {
  const set = await get(id, user, true);
  if (!set.questions.length || set.questions.length > 50) {
    throw conflict('SET_NOT_EXPORTABLE', 'An exported deck must contain 1 to 50 questions.');
  }
  return {
    title: set.title,
    questions: [...set.questions].sort((a, b) => a.question_id - b.question_id).map((question) => ({
      question_text: question.question_text,
      question_type: question.question_type,
      correct_index: question.correct_index,
      time_limit_sec: question.time_limit_sec,
      choices: [...question.choices].sort((a, b) => a.choice_index - b.choice_index).map((choice) => choice.choice_text),
    })),
  };
}

async function findEditableOrFail(id, user) {
  const questionSet = await findOwnedOrFail(id, user);
  if (await questionSetRepository.countSessions(id)) {
    throw conflict('QUESTION_SET_FROZEN', 'This question set is used in a game and cannot be changed.');
  }
  return questionSet;
}

async function update(id, changes, user) {
  const questionSet = await findEditableOrFail(id, user);
  return questionSetRepository.update(questionSet, changes);
}

// If a game used this set, the database refuses with a foreign key error.
// The error handler turns it into 409 through constraint-map.js.
async function remove(id, user) {
  const questionSet = await findOwnedOrFail(id, user);
  await questionSetRepository.remove(questionSet);
}

async function uploadCover(questionSet, picture) {
  return questionSetRepository.update(questionSet, { picture });
}

module.exports = { list, findAll, get, create, exportDeck, update, remove, uploadCover, findOrFail, findEditableOrFail };
