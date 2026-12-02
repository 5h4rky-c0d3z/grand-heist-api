const { QueryTypes } = require('sequelize');
const { sequelize } = require('../models');

const equipmentColumns = `e.equipment_id, e.name, e.equipment_type, e.price, e.sell_value,
  COALESCE(to_jsonb(b), to_jsonb(d), to_jsonb(f), to_jsonb(s), to_jsonb(x))
    - 'equipment_id' AS effect`;
const equipmentDetails = `LEFT JOIN beneficial_items b USING (equipment_id)
  LEFT JOIN defense_items d USING (equipment_id)
  LEFT JOIN buff_items f USING (equipment_id)
  LEFT JOIN sabotage_items s USING (equipment_id)
  LEFT JOIN special_items x USING (equipment_id)`;

function listEquipment(transaction) {
  return sequelize.query(`SELECT ${equipmentColumns} FROM equipment e ${equipmentDetails} ORDER BY e.equipment_id`, {
    type: QueryTypes.SELECT, transaction,
  });
}

async function createOffer(answerId, items, transaction) {
  const [offer] = await sequelize.query(
    'INSERT INTO reward_offers (answer_id) VALUES (:answerId) RETURNING offer_id',
    { type: QueryTypes.SELECT, replacements: { answerId }, transaction }
  );
  await sequelize.getQueryInterface().bulkInsert('reward_offer_options', items.map((item, index) => ({
    offer_id: offer.offer_id,
    option_index: index + 1,
    equipment_id: item.equipment_id,
  })), { transaction });
  return offer.offer_id;
}

async function findPendingOffer(playerId, transaction) {
  const [offer] = await sequelize.query(
    `SELECT r.offer_id FROM reward_offers r JOIN answers a ON r.answer_id = a.answer_id
      WHERE a.player_id = :playerId AND NOT r.is_chosen
      ORDER BY r.offer_id DESC LIMIT 1`,
    { type: QueryTypes.SELECT, replacements: { playerId }, transaction }
  );
  return offer || null;
}

function getOptions(offerId, transaction) {
  return sequelize.query(
    `SELECT o.option_index, ${equipmentColumns}
      FROM reward_offer_options o JOIN equipment e USING (equipment_id) ${equipmentDetails}
      WHERE o.offer_id = :offerId ORDER BY o.option_index`,
    { type: QueryTypes.SELECT, replacements: { offerId }, transaction }
  );
}

function listInventory(playerId, transaction) {
  return sequelize.query(
    `SELECT i.item_id, i.slot_no, i.charges_left, i.armed_at, ${equipmentColumns}
      FROM inventory_items i JOIN equipment e USING (equipment_id) ${equipmentDetails}
      WHERE i.player_id = :playerId ORDER BY i.slot_no`,
    { type: QueryTypes.SELECT, replacements: { playerId }, transaction }
  );
}

function storeItem(playerId, equipmentId, slot, charges, transaction) {
  return sequelize.query(
    `INSERT INTO inventory_items (player_id, equipment_id, slot_no, charges_left)
      VALUES (:playerId, :equipmentId, :slot, :charges)`,
    { replacements: { playerId, equipmentId, slot, charges }, transaction }
  );
}

function markChosen(offerId, transaction) {
  return sequelize.query('UPDATE reward_offers SET is_chosen = true WHERE offer_id = :offerId', {
    replacements: { offerId }, transaction,
  });
}

function deleteItem(itemId, transaction) {
  return sequelize.query('DELETE FROM inventory_items WHERE item_id = :itemId', {
    replacements: { itemId }, transaction,
  });
}

function armItem(itemId, armedAt, transaction) {
  return sequelize.query('UPDATE inventory_items SET armed_at = :armedAt WHERE item_id = :itemId', {
    replacements: { itemId, armedAt }, transaction,
  });
}

function spendCharge(itemId, transaction) {
  return sequelize.query('UPDATE inventory_items SET charges_left = charges_left - 1 WHERE item_id = :itemId', {
    replacements: { itemId }, transaction,
  });
}

function listMarket(sessionId, transaction) {
  return sequelize.query(
    `SELECT l.listing_id, l.stock, ${equipmentColumns}
      FROM shop_listings l JOIN equipment e USING (equipment_id) ${equipmentDetails}
      WHERE l.session_id = :sessionId ORDER BY l.listing_id`,
    { type: QueryTypes.SELECT, replacements: { sessionId }, transaction }
  );
}

function openMarket(sessionId, transaction) {
  return sequelize.query(
    `INSERT INTO shop_listings (session_id, equipment_id, stock)
      SELECT :sessionId, equipment_id, initial.stock FROM equipment
      JOIN (VALUES ('Coin Pouch', 5), ('Vault Shield', 3), ('Double Take', 3), ('Pickpocket', 2))
        AS initial(name, stock) USING (name)
      ON CONFLICT (session_id, equipment_id) DO NOTHING`,
    { replacements: { sessionId }, transaction }
  );
}

async function removeStock(listingId, transaction) {
  const [listing] = await sequelize.query(
    'UPDATE shop_listings SET stock = stock - 1 WHERE listing_id = :listingId AND stock > 0 RETURNING stock',
    { type: QueryTypes.SELECT, replacements: { listingId }, transaction }
  );
  return listing || null;
}

async function countAnswers(playerId, transaction) {
  const [result] = await sequelize.query('SELECT COUNT(*) AS count FROM answers WHERE player_id = :playerId', {
    type: QueryTypes.SELECT, replacements: { playerId }, transaction,
  });
  return Number(result.count);
}

module.exports = {
  listEquipment, createOffer, findPendingOffer, getOptions, listInventory, storeItem, markChosen,
  deleteItem, armItem, spendCharge, listMarket, openMarket, removeStock, countAnswers,
};
