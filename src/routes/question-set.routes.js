const { Router } = require('express');
const controller = require('../controllers/question-set.controller');
const questionsController = require('../controllers/questions.controller');
const rules = require('../validators/question-set.validator');
const questionRules = require('../validators/questions.validator');
const validate = require('../middlewares/validate');
const requireUser = require('../middlewares/require-user');
const uploadCover = require('../middlewares/upload-cover');

const router = Router();

// Every question-set endpoint is for hosts.
router.use(requireUser('HOST'));

router.get('/', rules.listRules, validate, controller.list);
router.post('/', rules.createRules, validate, controller.create);
router.get('/:id', rules.getRules, validate, controller.get);
router.patch('/:id', rules.updateRules, validate, controller.update);
router.delete('/:id', rules.idParam, validate, controller.remove);

// Nested questions under a question set.
// GET lists the set's questions; POST creates one with its choices in a transaction.
// PATCH/DELETE target an individual question.
router.get('/:id/questions', questionRules.idParam, validate, questionsController.list);
router.post('/:id/questions', [...questionRules.idParam, ...questionRules.createRules], validate, questionsController.create);
router.patch('/:id/questions/:questionId', [...questionRules.idParam, ...questionRules.questionIdParam, ...questionRules.updateRules], validate, questionsController.update);
router.delete('/:id/questions/:questionId', [...questionRules.idParam, ...questionRules.questionIdParam], validate, questionsController.remove);

// Cover image upload: one PNG or JPEG, at most 1 MB, server-generated file name.
router.put('/:id/cover', rules.idParam, validate, controller.checkCoverAccess, uploadCover, controller.uploadCover);

module.exports = router;
