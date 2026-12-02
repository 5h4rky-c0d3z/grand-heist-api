const { VaultTier } = require('../models');

function findByName(tierName, options = {}) {
  return VaultTier.findOne({ where: { tier_name: tierName }, ...options });
}

function findById(id, options = {}) {
  return VaultTier.findByPk(id, options);
}

// Production startup does not load the demo seeders.
function ensureDefaults() {
  return VaultTier.bulkCreate([
    { tier_name: 'EASY', coin_multiplier: 1, stealth_penalty: 10, loot_rate: 1, unlock_threshold: 0 },
    { tier_name: 'NORMAL', coin_multiplier: 1.5, stealth_penalty: 20, loot_rate: 1.5, unlock_threshold: 3 },
    { tier_name: 'HARD', coin_multiplier: 2, stealth_penalty: 35, loot_rate: 2, unlock_threshold: 3 },
  ], { ignoreDuplicates: true });
}

module.exports = { findByName, findById, ensureDefaults };
