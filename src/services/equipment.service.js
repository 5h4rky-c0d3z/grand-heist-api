const { conflict } = require('../errors/app-error');
const equipment = require('../repositories/rewards.repository');
const effects = require('../repositories/effects.repository');
const players = require('../repositories/player.repository');

function beneficialChanges(player, effect) {
  switch (effect.benefit_kind) {
    case 'COINS':
      return { coins: player.coins + effect.amount };
    case 'STEALTH':
      return { stealth: Math.min(100, player.stealth + effect.amount) };
    case 'LOOT_BOX': {
      const upper = Math.max(50, effect.amount);
      return { coins: player.coins + 50 + Math.floor(Math.random() * (upper - 49)) };
    }
    default:
      throw new Error('Unknown beneficial equipment effect.');
  }
}

async function applyItem(player, item, transaction) {
  if (item.equipment_type === 'BENEFICIAL') {
    await players.update(player, beneficialChanges(player, item.effect), { transaction });
  } else if (item.equipment_type === 'BUFF') {
    await effects.addCoinMultiplier(player.player_id, item.effect.modifier, item.effect.duration_questions, transaction);
  } else if (item.effect.special_kind === 'ANTI_DEBUFF') {
    if (!(await effects.cleanse(player.player_id, transaction))) {
      throw conflict('NO_ACTIVE_DEBUFF', 'There is no active debuff to remove.');
    }
  } else {
    throw conflict('ITEM_PASSIVE', 'This item must be held in inventory to take effect.');
  }
}

async function storeEquipment(playerId, item, transaction, slotToUse) {
  const items = await equipment.listInventory(playerId, transaction);
  const slot = slotToUse ?? [1, 2, 3].find((index) => !items.some((row) => row.slot_no === index));
  const defenseCount = items.filter((row) => row.equipment_type === 'DEFENSE').length;
  if (!slot || (item.equipment_type === 'DEFENSE' && defenseCount >= 2)) {
    throw conflict('INVENTORY_FULL', 'This item cannot fit in your inventory.');
  }
  const charges = item.equipment_type === 'DEFENSE' ? item.effect.max_charges : 1;
  await equipment.storeItem(playerId, item.equipment_id, slot, charges, transaction);
  return slot;
}

module.exports = { applyItem, storeEquipment };
