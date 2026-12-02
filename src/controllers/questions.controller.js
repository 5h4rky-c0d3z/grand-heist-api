const { matchedData } = require('express-validator');
const questionService = require('../services/questions.service');

// What a client is allowed to see of a question.
// The service already enforces that only the set's owner or an admin may
// call these endpoints, so correct_index and choices are always shown.
function toJson(question) {
  return {
    id: question.question_id,
    question_text: question.question_text,
    question_type: question.question_type,
    correct_index: question.correct_index,
    time_limit_sec: question.time_limit_sec,
    choices: (question.choices || []).map((c) => ({
      index: c.choice_index,
      text: c.choice_text,
    })),
  };
}

async function list(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const questions = await questionService.list(id, req.user);
  res.status(200).json(questions.map(toJson));
}

async function create(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const data = matchedData(req, { locations: ['body'] });
  const result = await questionService.create(id, data, req.user);
  res.status(201).json(toJson(result));
}

async function update(req, res) {
  const { id, questionId } = matchedData(req, { locations: ['params'] });
  const changes = matchedData(req, { locations: ['body'] });
  const result = await questionService.update(id, questionId, changes, req.user);
  res.status(200).json(toJson(result));
}

async function remove(req, res) {
  const { id, questionId } = matchedData(req, { locations: ['params'] });
  await questionService.remove(id, questionId, req.user);
  res.status(204).end();
}

module.exports = { list, create, update, remove };
