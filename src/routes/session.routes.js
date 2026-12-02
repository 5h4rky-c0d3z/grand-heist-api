const { Router } = require('express');
const sessionController = require('../controllers/session.controller');
const playerController = require('../controllers/player.controller');
const rewardsController = require('../controllers/rewards.controller');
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
router.post('/:code/inventory/sell', requireUser(), claimRules, validate, rewardsController.sellPending);

// Players are a part of a session, so their URLs sit under it.
router.post('/:code/players', requireUser(),
  playerRules.joinRules, validate, playerController.join);
router.get('/:code/players', requireUser(),
  sessionRules.codeParam, validate, playerController.list);

module.exports = router;
