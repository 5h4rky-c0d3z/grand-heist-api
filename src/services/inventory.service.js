const { sequelize } = require('../models');
const { conflict, notFound } = require('../errors/app-error');
const equipment = require('../repositories/rewards.repository');
const players = require('../repositories/player.repository');
const sessions = require('./session.service');
const { applyItem } = require('./equipment.service');

const TARGET_WINDOW_MS = 10_000;

async function list(code, user) {
  const session = await sessions.findOrFail(code);
  const player = await sessions.requireSeat(session.session_id, user.user_id);
  return equipment.listInventory(player.player_id);
}

async function heldItem(player, slot, transaction) {
  const items = await equipment.listInventory(player.player_id, transaction);
  const item = items.find((row) => row.slot_no === slot);
  if (!item) throw notFound('ITEM_NOT_FOUND', 'That inventory slot is empty.');
  return { item, items };
}

async function sell(code, user, slot) {
  return sequelize.transaction(async (transaction) => {
    const { player } = await sessions.requireActivePlayer(code, user, transaction);
    const { item } = await heldItem(player, slot, transaction);
    if (item.armed_at) throw conflict('ITEM_ARMED', 'Resolve the armed item before selling it.');
    await equipment.deleteItem(item.item_id, transaction);
    await players.update(player, { coins: player.coins + item.sell_value }, { transaction });
    return { item_id: item.item_id, coins: player.coins };
  });
}

async function use(code, user, slot) {
  return sequelize.transaction(async (transaction) => {
    const { player } = await sessions.requireActivePlayer(code, user, transaction);
    const { item, items } = await heldItem(player, slot, transaction);
    if (item.equipment_type === 'SABOTAGE') {
      const armed = items.find((row) => row.armed_at);
      const now = new Date();
      if (armed && now - armed.armed_at <= TARGET_WINDOW_MS) {
        throw conflict('ITEM_ARMED', 'Resolve the armed item before arming another.');
      }
      if (armed) {
        await equipment.deleteItem(armed.item_id, transaction);
        if (armed.item_id === item.item_id) return { expired: true };
      }
      await equipment.armItem(item.item_id, now, transaction);
      return { item_id: item.item_id, armed_until: new Date(now.getTime() + TARGET_WINDOW_MS) };
    }

    await applyItem(player, item, transaction);
    await equipment.deleteItem(item.item_id, transaction);
    return { item_id: item.item_id, coins: player.coins, stealth: player.stealth };
  }).then((result) => {
    if (result.expired) throw conflict('TARGET_WINDOW_EXPIRED', 'The armed item was forfeited.');
    return result;
  });
}

module.exports = { list, sell, use, TARGET_WINDOW_MS };
