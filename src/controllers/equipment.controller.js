const { matchedData } = require('express-validator');
const inventory = require('../services/inventory.service');
const market = require('../services/market.service');
const attacks = require('../services/attacks.service');

async function listInventory(req, res) {
  const { code } = matchedData(req);
  res.json(await inventory.list(code, req.user));
}

async function use(req, res) {
  const { code, slot } = matchedData(req);
  res.json(await inventory.use(code, req.user, slot));
}

async function listMarket(req, res) {
  const { code } = matchedData(req);
  res.json(await market.list(code, req.user));
}

async function purchase(req, res) {
  const { code, listing_id } = matchedData(req);
  res.status(201).json(await market.purchase(code, req.user, listing_id));
}

async function attack(req, res) {
  const { code, target_player_id } = matchedData(req);
  res.json(await attacks.attack(code, req.user, target_player_id));
}

module.exports = { listInventory, use, listMarket, purchase, attack };
