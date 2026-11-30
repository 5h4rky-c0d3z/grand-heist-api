const { Router } = require('express');
const controller = require('../controllers/user.controller');
const rules = require('../validators/auth.validator');
const validate = require('../middlewares/validate');
const requireUser = require('../middlewares/require-user');

// Every admin route needs an ADMIN caller. Guards run before validation.
const router = Router();
router.use(requireUser('ADMIN'));

router.get('/', controller.list);
router.patch('/:id/role', [...rules.idParam, ...rules.roleRules], validate, controller.changeRole);

module.exports = router;
