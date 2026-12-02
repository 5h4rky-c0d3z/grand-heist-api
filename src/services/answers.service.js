const answerRepository = require('../repositories/answers.repository');
const playerRepository = require('../repositories/player.repository');
const sessionService = require('./session.service');
const questionRepository = require('../repositories/questions.repository');
const vaultTiers = require('../repositories/vault-tier.repository');
const rewardRepository = require('../repositories/rewards.repository');
const rewards = require('./rewards.service');
const effects = require('../repositories/effects.repository');
const { sequelize } = require('../models');
const { conflict, badRequest } = require('../errors/app-error');

const BASE_COINS = 100;

function resolveAnswer(player, tier, isCorrect, buffMultiplier = 1) {
  const coinsEarned = isCorrect ? Math.round(BASE_COINS * Number(tier.coin_multiplier) * buffMultiplier) : 0;
  const stealth = isCorrect ? player.stealth : Math.max(0, player.stealth - tier.stealth_penalty);
  const changes = {
    coins: player.coins + coinsEarned,
    stealth,
    status: stealth === 0 ? 'busted' : 'active',
    answered_in_tier: player.answered_in_tier + 1,
  };
  if (changes.status === 'busted') changes.final_score = 0;
  return { coinsEarned, changes };
}

async function submitAnswer(code, user, questionId, choiceIndex) {
  const receivedAt = Date.now();
  return sequelize.transaction(async (transaction) => {
    const session = await sessionService.findOrFail(code, transaction);
    if (session.status !== 'playing') {
      throw conflict('GAME_NOT_RUNNING', 'This game is not running.');
    }
    const seat = await sessionService.requireSeat(session.session_id, user.user_id, { transaction });
    if (seat.status !== 'active') {
      throw conflict('PLAYER_NOT_ACTIVE', 'This player has already escaped or been busted.');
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
    if (await answerRepository.findByPlayerAndQuestion(seat.player_id, questionId, { transaction })) {
      throw conflict('ANSWER_ALREADY_RECORDED', 'You have already answered this question.');
    }
    const elapsedMs = Math.max(0, receivedAt - session.question_started_at.getTime());
    if (elapsedMs > question.time_limit_sec * 1000) {
      throw conflict('QUESTION_TIME_EXPIRED', 'The time limit for this question has passed.');
    }

    if (await rewardRepository.findPendingOffer(seat.player_id, transaction)) {
      throw conflict('REWARD_PENDING', 'Claim your pending reward before answering again.');
    }

    const tier = await vaultTiers.findById(seat.tier_id, { transaction });
    const isCorrect = choiceIndex === question.correct_index;
    const multiplier = isCorrect ? await effects.consumeCoinMultipliers(seat.player_id, transaction) : 1;
    const { coinsEarned, changes } = resolveAnswer(seat, tier, isCorrect, multiplier);
    const answer = await answerRepository.create({
      player_id: seat.player_id,
      question_id: questionId,
      choice_index: choiceIndex,
      is_correct: isCorrect,
      submitted_at: new Date(receivedAt),
    }, { transaction });
    await playerRepository.update(seat, changes, { transaction });
    const reward_offer = isCorrect ? await rewards.createOffer(answer.answer_id, tier.loot_rate, transaction) : null;
    return {
      isCorrect,
      reward_offer,
      coins_earned: coinsEarned,
      coins: changes.coins,
      stealth: changes.stealth,
      status: changes.status,
      vault: tier.tier_name,
      elapsedMs,
    };
  });
}

module.exports = { submitAnswer, resolveAnswer };
