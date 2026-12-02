const { GameSession, QuestionSet, Player } = require('../models');

// A session with its question set and players loaded, or null.
function findByCode(code) {
  return GameSession.findOne({
    where: { join_code: code },
    include: [
      { model: QuestionSet, as: 'questionSet' },
      { model: Player, as: 'players' },
    ],
  });
}

// Lock just the session row so answers and host updates use the same game state.
function lockByCode(code, transaction) {
  return GameSession.findOne({
    where: { join_code: code },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
}

// true if this code is already used by any session.
async function codeExists(code) {
  const count = await GameSession.count({ where: { join_code: code } });
  return count > 0;
}

function create(data) {
  return GameSession.create(data);
}

function update(session, changes, options) {
  return session.update(changes, options);
}

module.exports = { findByCode, lockByCode, codeExists, create, update };
