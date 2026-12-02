const { matchedData } = require('express-validator');
const sessionService = require('../services/session.service');

// What a client is allowed to see of a game.
function toJson(session) {
  return {
    code: session.join_code,
    status: session.status,
    started_at: session.started_at,
    ended_at: session.ended_at,
    current_position: session.current_position,
  };
}

// What a client is allowed to see of the current question.
// correct_index is never leaked to non-owners.
function toQuestionJson(question) {
  return {
    id: question.question_id,
    question_text: question.question_text,
    question_type: question.question_type,
    time_limit_sec: question.time_limit_sec,
    choices: (question.choices || []).map((c) => ({
      index: c.choice_index,
      text: c.choice_text,
    })),
  };
}

async function create(req, res) {
  const data = matchedData(req, { locations: ['body'] });
  const session = await sessionService.create(data, req.user);
  res.status(201).json(toJson(session));
}

async function get(req, res) {
  const { code } = matchedData(req, { locations: ['params'] });
  const session = await sessionService.get(code);
  res.status(200).json(toJson(session));
}

async function changeStatus(req, res) {
  const { code } = matchedData(req, { locations: ['params'] });
  const { status, current_position } = matchedData(req, { locations: ['body'] });
  const session = await sessionService.changeStatus(code, status, current_position, req.user);
  res.status(200).json(toJson(session));
}

// The current question and its choices, NEVER is_correct or correct_index.
async function question(req, res) {
  const { code } = matchedData(req, { locations: ['params'] });
  const questionData = await sessionService.getCurrentQuestion(code, req.user);
  res.status(200).json(toQuestionJson(questionData));
}

async function leaderboard(req, res) {
  const { code, limit = 10 } = matchedData(req);
  res.status(200).json(await sessionService.leaderboard(code, limit));
}

async function finalResults(req, res) {
  const { code } = matchedData(req);
  res.status(200).json(await sessionService.finalResults(code, req.user));
}

module.exports = { create, get, changeStatus, question, leaderboard, finalResults };
