const { QueryTypes } = require('sequelize');
const { sequelize } = require('../models');

async function cleanse(playerId, transaction) {
  const removed = await sequelize.query(
    "DELETE FROM status_effects WHERE player_id = :playerId AND effect_type = 'CURSED' RETURNING effect_id",
    { type: QueryTypes.SELECT, replacements: { playerId }, transaction }
  );
  return removed.length;
}

function addCoinMultiplier(playerId, magnitude, duration, transaction) {
  return sequelize.query(
    `INSERT INTO status_effects (player_id, effect_type, magnitude, questions_left)
      VALUES (:playerId, 'COIN_MULTIPLIER', :magnitude, :duration)`,
    { replacements: { playerId, magnitude, duration }, transaction }
  );
}

async function consumeCoinMultipliers(playerId, transaction) {
  const effects = await sequelize.query(
    `UPDATE status_effects SET questions_left = questions_left - 1
      WHERE player_id = :playerId AND effect_type = 'COIN_MULTIPLIER' AND questions_left > 0
      RETURNING magnitude`,
    { type: QueryTypes.SELECT, replacements: { playerId }, transaction }
  );
  return effects.reduce((multiplier, { magnitude }) => Math.max(multiplier, Number(magnitude)), 1);
}

module.exports = { cleanse, addCoinMultiplier, consumeCoinMultipliers };
