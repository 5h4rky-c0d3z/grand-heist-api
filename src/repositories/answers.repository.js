const { Answer } = require('../models');

function create(data, options = {}) {
  return Answer.create(data, options);
}

function findByPlayerAndQuestion(playerId, questionId) {
  return Answer.findOne({ where: { player_id: playerId, question_id: questionId } });
}

module.exports = { create, findByPlayerAndQuestion };
