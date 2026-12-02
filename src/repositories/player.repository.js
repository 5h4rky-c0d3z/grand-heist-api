const { Op } = require('sequelize');
const { Player, GameSession, sequelize } = require('../models');

// This account's seat in this session, or null (used for rejoin).
function findSeat(sessionId, userId, options = {}) {
  return Player.findOne({ where: { session_id: sessionId, user_id: userId }, ...options });
}

// A seat of this account in ANOTHER game that is 'playing', or null.
function findPlayingSeatElsewhere(userId, sessionId) {
  return Player.findOne({
    where: { user_id: userId, session_id: { [Op.ne]: sessionId } },
    include: [{
      model: GameSession,
      where: { status: 'playing' },
      attributes: ['join_code'],
    }],
  });
}

function countBySession(sessionId) {
  return Player.count({ where: { session_id: sessionId } });
}

function findAllBySession(sessionId) {
  return Player.findAll({
    where: { session_id: sessionId },
    order: [['player_id', 'ASC']],
  });
}

function create(data) {
  return Player.create(data);
}

function markCompleted(sessionId, setId, questionCount, transaction) {
  return sequelize.query(
    `UPDATE players AS p
      SET status = 'escaped'
      WHERE p.session_id = :sessionId AND p.status = 'active'
        AND (SELECT COUNT(*) FROM answers AS a
          JOIN questions AS q ON q.question_id = a.question_id
          WHERE a.player_id = p.player_id AND q.set_id = :setId) = :questionCount`,
    { replacements: { sessionId, setId, questionCount }, transaction }
  );
}

function addScore(player, points, transaction) {
  return player.increment('final_score', { by: points, transaction });
}

module.exports = {
  findSeat,
  markCompleted,
  addScore,
  findPlayingSeatElsewhere,
  countBySession,
  findAllBySession,
  create,
};