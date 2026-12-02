const { sequelize } = require('../models');
const { AppError, badRequest, conflict } = require('../errors/app-error');
const rewards = require('../repositories/rewards.repository');
const players = require('../repositories/player.repository');
const sessions = require('./session.service');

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

function applyBeneficial(player, effect) {
  switch (effect.benefit_kind) {
    case 'COINS':
      return { coins: player.coins + effect.amount };
    case 'STEALTH':
      return { stealth: Math.min(100, player.stealth + effect.amount) };
    case 'LOOT_BOX':
      return { coins: player.coins + 50 + Math.floor(Math.random() * (effect.amount - 49)) };
    default:
      throw new Error('Unknown beneficial equipment effect.');
  }
}

async function storeEquipment(playerId, option, transaction) {
  const items = await rewards.listInventory(playerId, transaction);
  const slot = [1, 2, 3].find((index) => !items.some((item) => item.slot_no === index));
  const defenseCount = items.filter((item) => item.equipment_type === 'DEFENSE').length;
  if (!slot || (option.equipment_type === 'DEFENSE' && defenseCount >= 2)) {
    throw conflict('INVENTORY_FULL', 'This reward is still pending because it cannot fit in your inventory.');
  }
  const charges = option.equipment_type === 'DEFENSE' ? option.effect.max_charges : 1;
  await rewards.storeItem(playerId, option.equipment_id, slot, charges, transaction);
  return slot;
}

async function resolvePendingReward(code, user, optionIndex, offerId, resolution) {
  return sequelize.transaction(async (transaction) => {
    const session = await sessions.findOrFail(code, transaction);
    if (session.status !== 'playing') {
      throw conflict('GAME_NOT_RUNNING', 'This game is not running.');
    }
    const player = await sessions.requireSeat(session.session_id, user.user_id, { transaction });
    if (player.status !== 'active') {
      throw conflict('PLAYER_NOT_ACTIVE', 'Only active players can claim rewards.');
    }

    const offer = await pendingOffer(player.player_id, transaction);
    if (!offer || (offerId !== undefined && offer.offer_id !== offerId)) {
      throw conflict('NO_PENDING_REWARD', 'That reward offer is no longer pending.');
    }
    const option = offer.options.find((candidate) => candidate.option_index === optionIndex);
    if (!option) throw badRequest('INVALID_REWARD_OPTION', 'That option does not belong to this reward offer.');

    let slot = null;
    if (resolution === 'sell') {
      await players.update(player, { coins: player.coins + option.sell_value }, { transaction });
    } else if (option.equipment_type === 'BENEFICIAL') {
      await players.update(player, applyBeneficial(player, option.effect), { transaction });
    } else {
      slot = await storeEquipment(player.player_id, option, transaction);
    }

    await rewards.markChosen(offer.offer_id, transaction);
    return { offer_id: offer.offer_id, reward: option, inventory_slot: slot, coins: player.coins, stealth: player.stealth };
  });
}

function claim(code, user, optionIndex, offerId) {
  return resolvePendingReward(code, user, optionIndex, offerId, 'claim');
}

function sellPending(code, user, optionIndex, offerId) {
  return resolvePendingReward(code, user, optionIndex, offerId, 'sell');
}

module.exports = { drawOptions, createOffer, pendingOffer, claim, sellPending };
