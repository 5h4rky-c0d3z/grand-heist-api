const { Router } = require('express');
const controller = require('../controllers/auth.controller');
const rules = require('../validators/auth.validator');
const validate = require('../middlewares/validate');
const requireUser = require('../middlewares/require-user');

// /auth/register and /auth/login work with no token: currentUser only sets
// req.user = null when there is no Authorization header, which these routes
// ignore. /auth/me is guarded so a caller is required.
const router = Router();

router.post('/register', rules.registerRules, validate, controller.register);
router.post('/login', rules.loginRules, validate, controller.login);
router.get('/me', requireUser(), controller.me);

module.exports = router;
