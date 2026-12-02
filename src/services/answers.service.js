const answerRepository = require('../repositories/answers.repository');
const playerRepository = require('../repositories/player.repository');
const sessionService = require('./session.service');
const questionRepository = require('../repositories/questions.repository');
const { sequelize } = require('../models');
const { AppError, conflict, badRequest } = require('../errors/app-error');

const BASE_POINTS = 1000;

function pointsFor(question, isCorrect, elapsedMs) {
  const limitMs = question.time_limit_sec * 1000;
  if (!isCorrect || !Number.isFinite(elapsedMs) || elapsedMs > limitMs) return 0;
  return Math.round(BASE_POINTS * (1 - Math.max(0, elapsedMs) / (2 * limitMs)));
}

async function submitAnswer(code, user, questionId, choiceIndex) {
  const receivedAt = Date.now();
  return sequelize.transaction(async (transaction) => {
    const session = await sessionService.findOrFail(code, transaction);
    if (session.status !== 'playing') {
      throw conflict('GAME_NOT_RUNNING', 'This game is not running.');
    }
    const seat = await playerRepository.findSeat(session.session_id, user.user_id, { transaction });
    if (!seat) {
      throw new AppError(403, 'NOT_SEATED', 'You are not seated in this game.');
    }
    const question = session.current_position > 0
      ? await questionRepository.findBySetIdAndPosition(session.set_id, session.current_position, { transaction })
      : null;
    if (!question || question.question_id !== questionId || !session.question_started_at) {
      throw conflict('NOT_NEXT_QUESTION', 'This is not the current question.');
    }
    if (!question.choices.some((choice) => choice.choice_index === choiceIndex)) {
      throw badRequest('INVALID_CHOICE', 'That choice does not belong to this question.');
    }

    const isCorrect = choiceIndex === question.correct_index;
    const elapsedMs = Math.max(0, receivedAt - session.question_started_at.getTime());
    const points = pointsFor(question, isCorrect, elapsedMs);
    await answerRepository.create({
      player_id: seat.player_id,
      question_id: questionId,
      choice_index: choiceIndex,
      is_correct: isCorrect,
      submitted_at: new Date(receivedAt),
    }, { transaction });
    await playerRepository.addScore(seat, points, transaction);
    return { points, isCorrect, elapsedMs };
  });
}

module.exports = { submitAnswer, pointsFor };
