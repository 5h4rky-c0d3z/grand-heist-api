const { matchedData } = require('express-validator');
const rewards = require('../services/rewards.service');

async function claim(req, res) {
  const { code, option_index, offer_id } = matchedData(req);
  const result = await rewards.claim(code, req.user, option_index, offer_id);
  res.status(201).json(result);
}

async function sellPending(req, res) {
  const { code, option_index, offer_id } = matchedData(req);
  const result = await rewards.sellPending(code, req.user, option_index, offer_id);
  res.status(200).json(result);
}

module.exports = { claim, sellPending };
