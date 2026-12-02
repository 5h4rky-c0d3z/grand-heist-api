const sessionService = require('./session.service');
const playerRepository = require('../repositories/player.repository');
const vaultTierRepository = require('../repositories/vault-tier.repository');
const questionRepository = require('../repositories/questions.repository');
const answerRepository = require('../repositories/answers.repository');
const rewardRepository = require('../repositories/rewards.repository');
const rewards = require('./rewards.service');
const { sequelize } = require('../models');
const { conflict } = require('../errors/app-error');
const { max_players: MAX_PLAYERS } = require('../config/game-info');

// Join, or rejoin. The order of the checks is part of the design:
// the first "no" decides the answer.
async function join(code, nickname, user) {
  return sequelize.transaction(async (transaction) => {
    const options = { transaction };
    const session = await sessionService.findOrFail(code, transaction);
    const seat = await playerRepository.findSeat(session.session_id, user.user_id, options);
    if (seat) return { session, player: seat, created: false };

    const elsewhere = await playerRepository.findPlayingSeatElsewhere(user.user_id, session.session_id, options);
    if (elsewhere) {
      throw conflict('ALREADY_IN_GAME', 'You are still playing another game. Finish it first.');
    }
    if (session.status === 'ended') {
      throw conflict('SESSION_ENDED', 'This game has ended.');
    }
    if (session.status !== 'waiting') {
      throw conflict('SESSION_NOT_JOINABLE', 'This game has already started.');
    }
    if (await playerRepository.countBySession(session.session_id, options) >= MAX_PLAYERS) {
      throw conflict('SESSION_FULL', 'This game is full.');
    }

    const tier = await vaultTierRepository.findByName('EASY', options);
    if (!tier) throw new Error('Vault tier configuration is missing EASY.');
    const player = await playerRepository.create({
      session_id: session.session_id,
      user_id: user.user_id,
      nickname,
      tier_id: tier.tier_id,
    }, options);
    return { session, player, created: true };
  });
}

async function list(code) {
  const session = await sessionService.findOrFail(code);
  return playerRepository.findAllBySession(session.session_id);
}

function playerProgress(player, tier) {
  return {
    player_id: player.player_id,
    nickname: player.nickname,
    coins: player.coins,
    stealth: player.stealth,
    vault: tier.tier_name,
    answered_in_tier: player.answered_in_tier,
    status: player.status,
    final_score: player.final_score,
  };
}

async function progress(code, user) {
  const session = await sessionService.findOrFail(code);
  const player = await sessionService.requireSeat(session.session_id, user.user_id);
  const tier = await vaultTierRepository.findById(player.tier_id);
  const reward_offer = session.status === 'playing' && player.status === 'active'
    ? await rewards.pendingOffer(player.player_id)
    : null;
  return { ...playerProgress(player, tier), reward_offer };
}

async function act(code, action, user) {
  return sequelize.transaction(async (transaction) => {
    const options = { transaction };
    const session = await sessionService.findOrFail(code, transaction);
    if (session.status !== 'playing') {
      throw conflict('GAME_NOT_RUNNING', 'This game is not running.');
    }
    const player = await sessionService.requireSeat(session.session_id, user.user_id, options);
    if (player.status !== 'active') {
      throw conflict('PLAYER_NOT_ACTIVE', 'This player has already escaped or been busted.');
    }

    const currentTier = await vaultTierRepository.findById(player.tier_id, options);
    const nextTierName = { EASY: 'NORMAL', NORMAL: 'HARD' }[currentTier.tier_name];
    let nextTier;
    if (action === 'escalate') {
      if (!nextTierName) throw conflict('ALREADY_TOP_TIER', 'You are already in the highest vault.');
      nextTier = await vaultTierRepository.findByName(nextTierName, options);
      if (player.answered_in_tier < nextTier.unlock_threshold) {
        throw conflict('TIER_NOT_UNLOCKED', 'Answer more questions in this vault before escalating.');
      }
    }

    const question = await questionRepository.findBySetIdAndPosition(session.set_id, session.current_position, options);
    if (!question || !await answerRepository.findByPlayerAndQuestion(player.player_id, question.question_id, options)) {
      throw conflict('ANSWER_REQUIRED', 'Answer the current question before changing vaults or escaping.');
    }

    if (await rewardRepository.findPendingOffer(player.player_id, transaction)) {
      throw conflict('REWARD_PENDING', 'Claim your pending reward before changing vaults or escaping.');
    }

    const changes = nextTier
      ? { tier_id: nextTier.tier_id, answered_in_tier: 0 }
      : { status: 'escaped', final_score: player.coins };
    await playerRepository.update(player, changes, options);
    return playerProgress(player, nextTier || currentTier);
  });
}

module.exports = { join, list, progress, act };