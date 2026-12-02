const { sequelize } = require('../models');
const { conflict, notFound } = require('../errors/app-error');
const equipment = require('../repositories/rewards.repository');
const players = require('../repositories/player.repository');
const sessions = require('./session.service');
const { applyItem, storeEquipment } = require('./equipment.service');

async function getOpenMarket(code, user, transaction) {
  const { session, player } = await sessions.requireActivePlayer(code, user, transaction);
  const answers = await equipment.countAnswers(player.player_id, transaction);
  if (!answers || answers % 5 !== 0) {
    throw conflict('MARKET_CLOSED', "The market opens after every fifth answer until the player's next answer.");
  }
  await equipment.openMarket(session.session_id, transaction);
  return { player, listings: await equipment.listMarket(session.session_id, transaction) };
}

function list(code, user) {
  return sequelize.transaction(async (transaction) => {
    const { listings } = await getOpenMarket(code, user, transaction);
    return listings;
  });
}

function purchase(code, user, listingId) {
  return sequelize.transaction(async (transaction) => {
    const { player, listings } = await getOpenMarket(code, user, transaction);
    const item = listings.find(({ listing_id }) => listing_id === listingId);
    if (!item) throw notFound('LISTING_NOT_FOUND', 'That listing is not in this game.');
    if (!item.stock) throw conflict('OUT_OF_STOCK', 'That item is sold out.');
    if (player.coins < item.price) throw conflict('INSUFFICIENT_COINS', 'You do not have enough coins.');

    const listing = await equipment.removeStock(item.listing_id, transaction);
    if (!listing) throw conflict('OUT_OF_STOCK', 'That item is sold out.');
    await players.update(player, { coins: player.coins - item.price }, { transaction });
    let slot = null;
    if (item.equipment_type === 'BENEFICIAL') {
      await applyItem(player, item, transaction);
    } else {
      slot = await storeEquipment(player.player_id, item, transaction);
    }
    return { listing_id: item.listing_id, stock: listing.stock, inventory_slot: slot, coins: player.coins };
  });
}

module.exports = { list, purchase };
