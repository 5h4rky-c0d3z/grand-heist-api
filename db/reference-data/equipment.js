const { QueryTypes } = require('sequelize');

const catalogue = [
  { name: 'Coin Pouch',         equipment_type: 'BENEFICIAL', price: 100, sell_value: 50 },
  { name: 'Stealth Tonic',      equipment_type: 'BENEFICIAL', price: 120, sell_value: 60 },
  { name: 'Loot Box',           equipment_type: 'BENEFICIAL', price: 100, sell_value: 50 },
  { name: 'Vault Shield',       equipment_type: 'DEFENSE',    price: 150, sell_value: 75 },
  { name: 'Double Take',        equipment_type: 'BUFF',       price: 200, sell_value: 100 },
  { name: 'Pickpocket',         equipment_type: 'SABOTAGE',   price: 180, sell_value: 90 },
  { name: 'Anti-Debuff Potion', equipment_type: 'SPECIAL',    price: 120, sell_value: 60 },
  { name: 'Reversal',           equipment_type: 'SPECIAL',    price: 160, sell_value: 80 },
];

async function ensureEquipment(queryInterface, transaction) {
  const insert = (table, rows) => queryInterface.bulkInsert(table, rows, { transaction, ignoreDuplicates: true });
  await insert('equipment', catalogue);
  const eq = {};
  for (const { name } of catalogue) {
    const [row] = await queryInterface.sequelize.query(
      'SELECT equipment_id FROM equipment WHERE name = :name',
      { type: QueryTypes.SELECT, replacements: { name }, transaction }
    );
    eq[name] = row.equipment_id;
  }

  // 6. subtype tables (share the equipment key)
  await insert('beneficial_items', [
    { equipment_id: eq['Coin Pouch'],    benefit_kind: 'COINS',    amount: 150 },
    { equipment_id: eq['Stealth Tonic'], benefit_kind: 'STEALTH',  amount: 20 },
    { equipment_id: eq['Loot Box'],      benefit_kind: 'LOOT_BOX', amount: 200 }, // top of the 50-200 range
  ]);
  await insert('defense_items', [
    { equipment_id: eq['Vault Shield'], max_charges: 1, blocks_kind: 'PICKPOCKET' },
  ]);
  await insert('buff_items', [
    { equipment_id: eq['Double Take'], effect_type: 'COIN_MULTIPLIER', modifier: 2.0, duration_questions: 3 },
  ]);
  await insert('sabotage_items', [
    { equipment_id: eq['Pickpocket'], sabotage_kind: 'PICKPOCKET', percent: 15 },
  ]);
  await insert('special_items', [
    { equipment_id: eq['Anti-Debuff Potion'], special_kind: 'ANTI_DEBUFF' },
    { equipment_id: eq['Reversal'],           special_kind: 'REVERSAL' },
  ]);

  return eq;
}

module.exports = { ensureEquipment, equipmentNames: catalogue.map(({ name }) => name) };
