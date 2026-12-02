const sessionRepository = require('../repositories/session.repository');
const questionSetService = require('./question-set.service');
const questionRepository = require('../repositories/questions.repository');
const playerRepository = require('../repositories/player.repository');
const { rankPlayers } = require('./results.service');
const { sequelize } = require('../models');
const { AppError, notFound, forbidden, conflict, badRequest } = require('../errors/app-error');

const MAX_CODE_TRIES = 10;

// Rule: the server makes the six-digit code (no leading 0). A client never chooses it.
async function generateCode() {
  for (let i = 0; i < MAX_CODE_TRIES; i += 1) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    // eslint-disable-next-line no-await-in-loop
    if (!(await sessionRepository.codeExists(code))) return code;
  }
  throw new Error('Could not generate a free join code.');
}

// Rule: a missing game is 404.
async function findOrFail(code, transaction) {
  const session = transaction
    ? await sessionRepository.lockByCode(code, transaction)
    : await sessionRepository.findByCode(code);
  if (!session) {
    throw notFound('SESSION_NOT_FOUND', `No game has the code ${code}.`);
  }
  return session;
}

// Rule: only the owner of the question set may start a game with it.
async function create(data, user) {
  const questionSet = await questionSetService.findOrFail(data.set_id);
  if (questionSet.host_id !== user.user_id) {
    throw forbidden('This question set belongs to another host.');
  }
  const code = await generateCode();
  const session = await sessionRepository.create({
    join_code: code,
    set_id: questionSet.set_id,
    status: 'waiting',
    current_position: 0,
  });
  return findOrFail(session.join_code);
}

function get(code) {
  return findOrFail(code);
}

// Allowed changes: waiting -> playing, playing -> ended, waiting -> ended.
// Anything else (including from 'ended') is well formed but not possible now: 409.
const ALLOWED = {
  waiting: ['playing', 'ended'],
  playing: ['ended'],
  ended: [],
};

// Only the host who owns the set may start, advance, or end a game.
async function changeStatus(code, newStatus, newPosition, user) {
  return sequelize.transaction(async (transaction) => {
    const session = await findOrFail(code, transaction);
    const questionSet = await questionSetService.findOrFail(session.set_id, { transaction });
    if (questionSet.host_id !== user.user_id) {
      throw forbidden('This game belongs to another host.');
    }
    if (newStatus === undefined && newPosition === undefined) {
      throw badRequest('VALIDATION_FAILED', 'status or current_position is required.');
    }
    if (newStatus !== undefined && !ALLOWED[session.status].includes(newStatus)) {
      throw conflict('INVALID_STATUS_CHANGE', `A game that is ${session.status} cannot become ${newStatus}.`);
    }

    const starting = newStatus === 'playing';
    const ending = newStatus === 'ended';
    if (newPosition !== undefined) {
      if (ending || (!starting && session.status !== 'playing')) {
        throw conflict('GAME_NOT_RUNNING', 'Questions can only advance while the game is playing.');
      }
      if (newPosition !== session.current_position + 1) {
        throw conflict('NOT_NEXT_QUESTION', 'You can only move to the next question.');
      }
    }

    const now = new Date();
    const changes = newStatus === undefined ? {} : { status: newStatus };
    if (starting || newPosition !== undefined) {
      const questionCount = await questionRepository.countBySet(session.set_id, { transaction });
      const position = starting ? 1 : newPosition;
      if (position > questionCount) {
        throw conflict('NO_MORE_QUESTIONS', 'There are no more questions.');
      }
      changes.current_position = position;
      changes.question_started_at = now;
    }
    if (starting) changes.started_at = now;
    if (ending) {
      changes.ended_at = now;
      await playerRepository.bankActivePlayers(session.session_id, transaction);
    }
    return sessionRepository.update(session, changes, { transaction });
  });
}

async function requireSeat(sessionId, userId, options) {
  const player = await playerRepository.findSeat(sessionId, userId, options);
  if (!player) throw new AppError(403, 'NOT_SEATED', 'You are not seated in this game.');
  return player;
}

async function requireActivePlayer(code, user, transaction) {
  const session = await findOrFail(code, transaction);
  if (session.status !== 'playing') {
    throw conflict('GAME_NOT_RUNNING', 'This game is not running.');
  }
  const player = await requireSeat(session.session_id, user.user_id, { transaction });
  if (player.status !== 'active') {
    throw conflict('PLAYER_NOT_ACTIVE', 'This player has already escaped or been busted.');
  }
  return { session, player };
}

async function getCurrentQuestion(code, user) {
  const session = await findOrFail(code);
  if (session.status !== 'playing') {
    throw conflict('GAME_NOT_RUNNING', 'This game is not running.');
  }
  if (session.questionSet.host_id !== user.user_id) {
    const player = await requireSeat(session.session_id, user.user_id);
    if (player.status !== 'active') {
      throw conflict('PLAYER_NOT_ACTIVE', 'This player has already escaped or been busted.');
    }
  }
  if (session.current_position < 1) {
    throw conflict('NO_MORE_QUESTIONS', 'There is no current question.');
  }
  const question = await questionRepository.findBySetIdAndPosition(session.set_id, session.current_position);
  if (!question) {
    throw conflict('NO_MORE_QUESTIONS', 'There are no more questions.');
  }
  return question;
}

async function rankSessionPlayers(session, final) {
  const players = await playerRepository.findAllBySession(session.session_id);
  const entries = players.map((player) => ({
    player_id: player.player_id,
    nickname: player.nickname,
    status: player.status,
    score: player.status === 'active' ? player.coins : player.final_score,
    completed: final ? player.status === 'escaped' : player.status !== 'busted',
  }));
  return rankPlayers(entries);
}

async function leaderboard(code, limit) {
  const session = await findOrFail(code);
  const ranked = await rankSessionPlayers(session, session.status === 'ended');
  return ranked.filter(({ rank }) => rank !== null).slice(0, limit)
    .map(({ player_id, nickname, score, rank }) => ({ player_id, nickname, score, rank }));
}

async function finalResults(code, user) {
  const session = await findOrFail(code);
  if (session.questionSet.host_id !== user.user_id) {
    await requireSeat(session.session_id, user.user_id);
  }
  if (session.status !== 'ended') {
    throw conflict('RESULTS_NOT_READY', 'The host has not ended this game.');
  }
  const ranked = await rankSessionPlayers(session, true);
  return {
    session_code: session.join_code,
    players: ranked.map(({ nickname, score, status, rank }) => ({ nickname, score, status, rank })),
  };
}

module.exports = { findOrFail, requireSeat, create, get, requireActivePlayer, changeStatus, getCurrentQuestion, leaderboard, finalResults };
