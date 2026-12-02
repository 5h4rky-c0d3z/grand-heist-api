const { Router } = require('express');
const controller = require('../controllers/answers.controller');
const rules = require('../validators/answers.validator');
const validate = require('../middlewares/validate');
const requireUser = require('../middlewares/require-user');

const router = Router({ mergeParams: true });

router.post('/', requireUser(), rules.answerRules, validate, controller.submit);

module.exports = router;
