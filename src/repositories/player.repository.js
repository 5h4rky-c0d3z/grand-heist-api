const { Op } = require('sequelize');
const { Player, GameSession, sequelize } = require('../models');

// This account's seat in this session, or null (used for rejoin).
function findSeat(sessionId, userId, options = {}) {
  return Player.findOne({ where: { session_id: sessionId, user_id: userId }, ...options });
}

// A seat of this account in ANOTHER game that is 'playing', or null.
function findPlayingSeatElsewhere(userId, sessionId, options = {}) {
  return Player.findOne({
    where: { user_id: userId, session_id: { [Op.ne]: sessionId } },
    include: [{
      model: GameSession,
      where: { status: 'playing' },
      attributes: ['join_code'],
    }],
    ...options,
  });
}

function countBySession(sessionId, options = {}) {
  return Player.count({ where: { session_id: sessionId }, ...options });
}

function findAllBySession(sessionId) {
  return Player.findAll({
    where: { session_id: sessionId },
    order: [['player_id', 'ASC']],
  });
}

function create(data, options) {
  return Player.create(data, options);
}

function bankActivePlayers(sessionId, transaction) {
  return Player.update(
    { status: 'escaped', final_score: sequelize.col('coins') },
    { where: { session_id: sessionId, status: 'active' }, transaction }
  );
}

function findBySessionAndId(sessionId, playerId, transaction) {
  return Player.findOne({ where: { session_id: sessionId, player_id: playerId }, transaction });
}

function update(player, changes, options) {
  return player.update(changes, options);
}

module.exports = {
  findSeat,
  findBySessionAndId,
  bankActivePlayers,
  update,
  findPlayingSeatElsewhere,
  countBySession,
  findAllBySession,
  create,
};
