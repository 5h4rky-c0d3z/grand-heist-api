jest.mock('../../src/repositories/answers.repository', () => ({ create: jest.fn() }));
jest.mock('../../src/repositories/player.repository', () => ({
  findSeat: jest.fn(),
  addScore: jest.fn(),
}));
jest.mock('../../src/repositories/questions.repository', () => ({ findBySetIdAndPosition: jest.fn() }));
jest.mock('../../src/services/session.service', () => ({ findOrFail: jest.fn() }));
jest.mock('../../src/models', () => ({ sequelize: { transaction: jest.fn() } }));

const { pointsFor, submitAnswer } = require('../../src/services/answers.service');
const answerRepository = require('../../src/repositories/answers.repository');
const playerRepository = require('../../src/repositories/player.repository');
const questionRepository = require('../../src/repositories/questions.repository');
const sessionService = require('../../src/services/session.service');
const { sequelize } = require('../../src/models');

describe('Grand Heist scoring', () => {
  test.each([
    ['instant correct answer', true, 0, 1000],
    ['halfway correct answer', true, 10_000, 750],
    ['correct answer at the limit', true, 20_000, 500],
    ['correct answer one millisecond late', true, 20_001, 0],
    ['incorrect answer', false, 0, 0],
  ])('%s earns the expected points', (_name, correct, elapsed, expected) => {
    expect(pointsFor({ time_limit_sec: 20 }, correct, elapsed)).toBe(expected);
  });
});

describe('answer guards', () => {
  const transaction = {};

  beforeEach(() => {
    jest.clearAllMocks();
    sequelize.transaction.mockImplementation((work) => work(transaction));
    sessionService.findOrFail.mockResolvedValue({ session_id: 9, status: 'playing' });
  });

  test('a player without a seat cannot record an answer or change a score', async () => {
    playerRepository.findSeat.mockResolvedValue(null);

    await expect(submitAnswer('412345', { user_id: 14 }, 8, 0))
      .rejects.toMatchObject({ status: 403, code: 'NOT_SEATED' });
    expect(playerRepository.findSeat).toHaveBeenCalledWith(9, 14, { transaction });
    expect(questionRepository.findBySetIdAndPosition).not.toHaveBeenCalled();
    expect(answerRepository.create).not.toHaveBeenCalled();
    expect(playerRepository.addScore).not.toHaveBeenCalled();
  });
});
