// The single place that maps URLs to route files.
const { Router } = require('express');
const currentUser = require('../middlewares/current-user');

const router = Router();

// Hub Contract endpoints are mounted before currentUser.
// The /results endpoint additionally requires the Hub API key.
router.use('/health', require('./health.routes'));
router.use('/game-info', require('./game-info.routes'));
router.use('/results', require('./results.routes'));
router.use(require('./docs.routes'));

// From here on, req.user says who is calling (or null).
router.use(currentUser);

// /auth works with no token (currentUser only sets req.user = null when there
// is no header). /auth/me and /users are guarded inside their route files.
router.use('/auth', require('./auth.routes'));
router.use('/users', require('./user.routes'));

// Mount your modules here, one line each.
router.use('/question-sets', require('./question-set.routes'));
router.use('/sessions', require('./session.routes'));
module.exports = router;