jest.mock('../../src/repositories/answers.repository', () => ({
  create: jest.fn(), findByPlayerAndQuestion: jest.fn(),
}));
jest.mock('../../src/repositories/player.repository', () => ({ update: jest.fn() }));
jest.mock('../../src/repositories/questions.repository', () => ({ findBySetIdAndPosition: jest.fn() }));
jest.mock('../../src/repositories/vault-tier.repository', () => ({ findById: jest.fn() }));
jest.mock('../../src/services/session.service', () => ({ findOrFail: jest.fn(), requireSeat: jest.fn() }));
jest.mock('../../src/repositories/rewards.repository', () => ({ findPendingOffer: jest.fn() }));
jest.mock('../../src/services/rewards.service', () => ({ createOffer: jest.fn() }));
jest.mock('../../src/repositories/effects.repository', () => ({ consumeCoinMultipliers: jest.fn().mockResolvedValue(1) }));
jest.mock('../../src/models', () => ({ sequelize: { transaction: jest.fn() } }));

const { resolveAnswer, submitAnswer } = require('../../src/services/answers.service');
const answers = require('../../src/repositories/answers.repository');
const players = require('../../src/repositories/player.repository');
const questions = require('../../src/repositories/questions.repository');
const vaultTiers = require('../../src/repositories/vault-tier.repository');
const sessions = require('../../src/services/session.service');
const { sequelize } = require('../../src/models');
const { AppError } = require('../../src/errors/app-error');

const easy = { tier_name: 'EASY', coin_multiplier: '1.00', stealth_penalty: 10 };
const player = { player_id: 14, status: 'active', tier_id: 1, coins: 0, stealth: 100, answered_in_tier: 0 };

test.each([['1.00', 100], ['1.50', 150], ['2.00', 200]])(
  'a correct answer with vault multiplier %s earns %i coins',
  (multiplier, expected) => {
    expect(resolveAnswer(player, { ...easy, coin_multiplier: multiplier }, true))
      .toEqual({ coinsEarned: expected, changes: { coins: expected, stealth: 100, status: 'active', answered_in_tier: 1 } });
  }
);

test('wrong answers lose the vault penalty and reaching zero busts the player', () => {
  expect(resolveAnswer(player, easy, false).changes).toMatchObject({ stealth: 90, coins: 0, status: 'active' });
  expect(resolveAnswer({ ...player, coins: 350, stealth: 30 }, { stealth_penalty: 35 }, false).changes)
    .toMatchObject({ stealth: 0, status: 'busted', final_score: 0, coins: 350 });
});

describe('server timing and answer guards', () => {
  const transaction = {};

  beforeEach(() => {
    jest.resetAllMocks();
    jest.spyOn(Date, 'now').mockReturnValue(25_000);
    sequelize.transaction.mockImplementation((work) => work(transaction));
    sessions.findOrFail.mockResolvedValue({
      session_id: 9, set_id: 5, status: 'playing', current_position: 1, question_started_at: new Date(5_000),
    });
    sessions.requireSeat.mockResolvedValue(player);
    questions.findBySetIdAndPosition.mockResolvedValue({
      question_id: 8, correct_index: 0, time_limit_sec: 20, choices: [{ choice_index: 0 }, { choice_index: 1 }],
    });
    vaultTiers.findById.mockResolvedValue(easy);
    require('../../src/repositories/effects.repository').consumeCoinMultipliers.mockResolvedValue(1);
    answers.create.mockResolvedValue({ answer_id: 1 });
  });

  afterEach(() => jest.restoreAllMocks());

  test.each([5_000, 15_000, 25_000])('on-time correct answer at timestamp %i earns 100 coins', async (receivedAt) => {
    Date.now.mockReturnValue(receivedAt);
    await expect(submitAnswer('412345', { user_id: 14 }, 8, 0)).resolves.toMatchObject({ coins_earned: 100 });
    expect(answers.create).toHaveBeenCalledWith(expect.objectContaining({ is_correct: true }), { transaction });
    expect(players.update).toHaveBeenCalledWith(player, expect.objectContaining({ coins: 100 }), { transaction });
  });

  test('a late answer writes neither an answer nor a penalty', async () => {
    Date.now.mockReturnValue(25_001);
    await expect(submitAnswer('412345', { user_id: 14 }, 8, 1))
      .rejects.toMatchObject({ status: 409, code: 'QUESTION_TIME_EXPIRED' });
    expect(answers.create).not.toHaveBeenCalled();
    expect(players.update).not.toHaveBeenCalled();
  });

  test('a caller without a seat cannot record an answer or change progress', async () => {
    sessions.requireSeat.mockRejectedValue(new AppError(403, 'NOT_SEATED'));
    await expect(submitAnswer('412345', { user_id: 14 }, 8, 0)).rejects.toMatchObject({ code: 'NOT_SEATED' });
    expect(answers.create).not.toHaveBeenCalled();
    expect(players.update).not.toHaveBeenCalled();
  });
});
