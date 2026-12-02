const { matchedData } = require('express-validator');
const answerService = require('../services/answers.service');

async function submit(req, res) {
  const { code, question_id, choice_id, choice_index } = matchedData(req);
  const result = await answerService.submitAnswer(code, req.user, question_id, choice_id ?? choice_index);
  res.status(201).json(result);
}

module.exports = { submit };
