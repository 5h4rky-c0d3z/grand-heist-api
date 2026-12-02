const { Answer } = require('../models');

function create(data, options = {}) {
  return Answer.create(data, options);
}

function findByPlayerAndQuestion(playerId, questionId, options = {}) {
  return Answer.findOne({ where: { player_id: playerId, question_id: questionId }, ...options });
}

module.exports = { create, findByPlayerAndQuestion };
