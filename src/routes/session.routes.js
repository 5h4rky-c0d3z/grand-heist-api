const { Router } = require('express');
const sessionController = require('../controllers/session.controller');
const playerController = require('../controllers/player.controller');
const rewardsController = require('../controllers/rewards.controller');
const equipmentController = require('../controllers/equipment.controller');
const equipmentRules = require('../validators/equipment.validator');
const { claimRules } = require('../validators/reward.validator');
const sessionRules = require('../validators/session.validator');
const playerRules = require('../validators/player.validator');
const validate = require('../middlewares/validate');
const requireUser = require('../middlewares/require-user');

const router = Router();

router.post('/', requireUser('HOST'),
  sessionRules.createRules, validate, sessionController.create);
router.get('/:code', requireUser(),
  sessionRules.codeParam, validate, sessionController.get);
router.patch('/:code', requireUser('HOST'),
  sessionRules.statusRules, validate, sessionController.changeStatus);

// Current question and its choices (never is_correct).
router.get('/:code/question', requireUser(),
  sessionRules.codeParam, validate, sessionController.question);

router.get('/:code/leaderboard', requireUser(),
  sessionRules.leaderboardRules, validate, sessionController.leaderboard);

router.get('/:code/results', requireUser(),
  sessionRules.codeParam, validate, sessionController.finalResults);

// Submit an answer to the current question.
router.use('/:code/answers', require('./answers.routes'));

router.get('/:code/players/me', requireUser(),
  sessionRules.codeParam, validate, playerController.progress);
router.patch('/:code/players/me', requireUser(),
  playerRules.actionRules, validate, playerController.act);

router.post('/:code/rewards', requireUser(), claimRules, validate, rewardsController.claim);
router.get('/:code/inventory', requireUser(), sessionRules.codeParam, validate, equipmentController.listInventory);
router.post('/:code/inventory/sell', requireUser(), equipmentRules.sellRules, validate, rewardsController.sell);
router.post('/:code/inventory/swap', requireUser(), equipmentRules.swapRules, validate, rewardsController.swap);
router.post('/:code/inventory/:slot/use', requireUser(), equipmentRules.useRules, validate, equipmentController.use);
router.get('/:code/market', requireUser(), sessionRules.codeParam, validate, equipmentController.listMarket);
router.post('/:code/market/purchases', requireUser(), equipmentRules.purchaseRules, validate, equipmentController.purchase);
router.post('/:code/attacks', requireUser(), equipmentRules.attackRules, validate, equipmentController.attack);

// Players are a part of a session, so their URLs sit under it.
router.post('/:code/players', requireUser(),
  playerRules.joinRules, validate, playerController.join);
router.get('/:code/players', requireUser(),
  sessionRules.codeParam, validate, playerController.list);

module.exports = router;
