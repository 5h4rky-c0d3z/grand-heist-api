const { sequelize } = require('../models');
const { AppError, badRequest, conflict } = require('../errors/app-error');
const rewards = require('../repositories/rewards.repository');
const players = require('../repositories/player.repository');
const sessions = require('./session.service');
const { applyItem, storeEquipment } = require('./equipment.service');

function drawOptions(catalogue, lootRate, random = Math.random) {
  if (catalogue.length < 3) {
    throw new AppError(503, 'EQUIPMENT_UNAVAILABLE', 'The equipment catalogue needs three or more items.');
  }

  const remaining = catalogue.map((item) => ({
    item,
    weight: item.price >= 150 ? Number(lootRate) : 1,
  }));

  return Array.from({ length: 3 }, () => {
    let ticket = random() * remaining.reduce((total, entry) => total + entry.weight, 0);
    const index = remaining.findIndex(({ weight }) => {
      ticket -= weight;
      return ticket < 0;
    });
    return remaining.splice(index, 1)[0].item;
  });
}

async function createOffer(answerId, lootRate, transaction) {
  const items = drawOptions(await rewards.listEquipment(transaction), lootRate);
  const offerId = await rewards.createOffer(answerId, items, transaction);
  return { offer_id: offerId, options: items.map((item, index) => ({ option_index: index + 1, ...item })) };
}

async function pendingOffer(playerId, transaction) {
  const offer = await rewards.findPendingOffer(playerId, transaction);
  if (!offer) return null;
  return { ...offer, options: await rewards.getOptions(offer.offer_id, transaction) };
}

async function resolvePendingReward(code, user, optionIndex, offerId, resolution, slotToReplace) {
  return sequelize.transaction(async (transaction) => {
    const { player } = await sessions.requireActivePlayer(code, user, transaction);

    const offer = await pendingOffer(player.player_id, transaction);
    if (!offer || (offerId !== undefined && offer.offer_id !== offerId)) {
      throw conflict('NO_PENDING_REWARD', 'That reward offer is no longer pending.');
    }
    const option = offer.options.find((candidate) => candidate.option_index === optionIndex);
    if (!option) throw badRequest('INVALID_REWARD_OPTION', 'That option does not belong to this reward offer.');

    let slot = null;
    if (resolution === 'sell') {
      await players.update(player, { coins: player.coins + option.sell_value }, { transaction });
    } else if (resolution === 'swap') {
      if (option.equipment_type === 'BENEFICIAL') {
        throw badRequest('USE_REWARD_DIRECTLY', 'Beneficial items apply immediately when claimed.');
      }
      const items = await rewards.listInventory(player.player_id, transaction);
      const held = items.find((item) => item.slot_no === slotToReplace);
      if (!held) throw new AppError(404, 'ITEM_NOT_FOUND', 'That inventory slot is empty.');
      if (held.armed_at) throw conflict('ITEM_ARMED', 'Resolve the armed item before swapping it.');
      await rewards.deleteItem(held.item_id, transaction);
      slot = await storeEquipment(player.player_id, option, transaction, held.slot_no);
      await players.update(player, { coins: player.coins + held.sell_value }, { transaction });
    } else if (resolution === 'use' || option.equipment_type === 'BENEFICIAL') {
      await applyItem(player, option, transaction);
    } else {
      slot = await storeEquipment(player.player_id, option, transaction);
    }

    await rewards.markChosen(offer.offer_id, transaction);
    return { offer_id: offer.offer_id, reward: option, inventory_slot: slot, coins: player.coins, stealth: player.stealth };
  });
}

function claim(code, user, optionIndex, offerId, useNow = false) {
  return resolvePendingReward(code, user, optionIndex, offerId, useNow ? 'use' : 'claim');
}

function sellPending(code, user, optionIndex, offerId) {
  return resolvePendingReward(code, user, optionIndex, offerId, 'sell');
}

function swap(code, user, optionIndex, offerId, slot) {
  return resolvePendingReward(code, user, optionIndex, offerId, 'swap', slot);
}

module.exports = { drawOptions, createOffer, pendingOffer, claim, sellPending, swap };
