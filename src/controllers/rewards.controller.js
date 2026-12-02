const { matchedData } = require('express-validator');
const rewards = require('../services/rewards.service');
const inventory = require('../services/inventory.service');

async function claim(req, res) {
  const { code, option_index, offer_id, use_now } = matchedData(req);
  const result = await rewards.claim(code, req.user, option_index, offer_id, use_now);
  res.status(201).json(result);
}

async function sell(req, res) {
  const { code, option_index, offer_id, slot } = matchedData(req);
  const result = slot === undefined
    ? await rewards.sellPending(code, req.user, option_index, offer_id)
    : await inventory.sell(code, req.user, slot);
  res.status(200).json(result);
}

async function swap(req, res) {
  const { code, option_index, offer_id, slot } = matchedData(req);
  res.json(await rewards.swap(code, req.user, option_index, offer_id, slot));
}

module.exports = { claim, sell, swap };
