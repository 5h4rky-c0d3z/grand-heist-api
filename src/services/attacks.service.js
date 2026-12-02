const { sequelize } = require('../models');
const { badRequest, conflict, notFound } = require('../errors/app-error');
const equipment = require('../repositories/rewards.repository');
const players = require('../repositories/player.repository');
const sessions = require('./session.service');
const { TARGET_WINDOW_MS } = require('./inventory.service');

async function attack(code, user, targetId) {
  const receivedAt = Date.now();
  const result = await sequelize.transaction(async (transaction) => {
    const { session, player } = await sessions.requireActivePlayer(code, user, transaction);
    const held = await equipment.listInventory(player.player_id, transaction);
    const armed = held.find((item) => item.equipment_type === 'SABOTAGE' && item.armed_at);
    if (!armed) throw conflict('NO_ARMED_ITEM', 'Arm a Sabotage item first.');
    if (receivedAt - armed.armed_at.getTime() > TARGET_WINDOW_MS) {
      await equipment.deleteItem(armed.item_id, transaction);
      return { expired: true };
    }

    if (targetId === player.player_id) throw badRequest('INVALID_TARGET', 'Choose another player.');
    const target = await players.findBySessionAndId(session.session_id, targetId, transaction);
    if (!target) throw notFound('TARGET_NOT_FOUND', 'That player is not in this game.');
    if (target.status !== 'active') throw conflict('TARGET_NOT_ACTIVE', 'The target is no longer active.');

    const targetItems = await equipment.listInventory(target.player_id, transaction);
    const shield = targetItems.find((item) => item.equipment_type === 'DEFENSE'
      && item.charges_left > 0 && item.effect.blocks_kind === armed.effect.sabotage_kind);
    const reversal = targetItems.find((item) => item.effect.special_kind === 'REVERSAL');
    let outcome = 'hit';
    let coinsLost = 0;

    if (shield) {
      await equipment.spendCharge(shield.item_id, transaction);
      outcome = 'blocked';
    } else {
      const affected = reversal ? player : target;
      if (reversal) {
        await equipment.deleteItem(reversal.item_id, transaction);
        outcome = 'reflected';
      }
      coinsLost = Math.floor(affected.coins * Number(armed.effect.percent) / 100);
      await players.update(affected, { coins: affected.coins - coinsLost }, { transaction });
    }
    await equipment.deleteItem(armed.item_id, transaction);
    return { target_player_id: target.player_id, outcome, coins_lost: coinsLost };
  });

  if (result.expired) throw conflict('TARGET_WINDOW_EXPIRED', 'The armed item was forfeited.');
  return result;
}

module.exports = { attack };
