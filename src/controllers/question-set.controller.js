const { matchedData } = require('express-validator');
const questionSetService = require('../services/question-set.service');
const { envelope } = require('../utils/paginate');

// What a client is allowed to see of a question set.
function toJson(questionSet) {
  return {
    id: questionSet.set_id,
    title: questionSet.title,
    host_id: questionSet.host_id,
    created_at: questionSet.created_at,
    picture: questionSet.picture || null,
    questions: (questionSet.questions || []).map((q) => ({
      id: q.question_id,
      question_text: q.question_text,
      question_type: q.question_type,
      correct_index: q.correct_index,
      time_limit_sec: q.time_limit_sec,
      choices: (q.choices || []).map((c) => ({
        index: c.choice_index,
        text: c.choice_text,
      })),
    })),
  };
}

async function list(req, res) {
  const md = matchedData(req, { locations: ['query'] }) || {};
  const { page = 1, limit = 10, sort, q } = md;
  const isAdmin = req.user.role === 'ADMIN';
  const result = isAdmin
    ? await questionSetService.findAll({ page, limit, sort, q })
    : await questionSetService.list(req.user.user_id, { page, limit, sort, q });
  res.status(200).json(envelope(result.rows, result.count, { page, limit }));
}

async function get(req, res) {
  const { id, include, format } = matchedData(req);
  if (format === 'hub') {
    return res.status(200).json(await questionSetService.exportDeck(id, req.user));
  }
  const questionSet = await questionSetService.get(id, req.user, include === 'questions');
  res.status(200).json(toJson(questionSet));
}

async function create(req, res) {
  const data = matchedData(req, { locations: ['body'] });
  const questionSet = await questionSetService.create(data, req.user);
  res.status(201).json(toJson(questionSet));
}

async function update(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const changes = matchedData(req, { locations: ['body'] });
  const questionSet = await questionSetService.update(id, changes, req.user);
  res.status(200).json(toJson(questionSet));
}

async function remove(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  await questionSetService.remove(id, req.user);
  res.status(204).end();
}

async function checkCoverAccess(req, res, next) {
  const { id } = matchedData(req, { locations: ['params'] });
  req.editableQuestionSet = await questionSetService.findEditableOrFail(id, req.user);
  next();
}

async function uploadCover(req, res) {
  const picture = `/uploads/covers/${req.file.filename}`;
  const questionSet = await questionSetService.uploadCover(req.editableQuestionSet, picture);
  res.status(200).json(toJson(questionSet));
}

module.exports = { list, get, create, update, remove, checkCoverAccess, uploadCover };
