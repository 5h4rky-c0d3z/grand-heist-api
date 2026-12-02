jest.mock('../../src/repositories/question-set.repository', () => ({
  findById: jest.fn(),
  countSessions: jest.fn(),
}));
jest.mock('../../src/repositories/questions.repository', () => ({ create: jest.fn() }));
jest.mock('../../src/repositories/question-choices.repository', () => ({ replaceAll: jest.fn() }));
jest.mock('../../src/models', () => ({ sequelize: { transaction: jest.fn() } }));

const questionSets = require('../../src/repositories/question-set.repository');
const questions = require('../../src/repositories/questions.repository');
const { sequelize } = require('../../src/models');
const { create } = require('../../src/services/questions.service');

test('a question with no matching correct choice fails before any writes', async () => {
  questionSets.findById.mockResolvedValue({ set_id: 3, host_id: 17 });
  questionSets.countSessions.mockResolvedValue(0);

  await expect(create(3, { choices: ['Gold', 'Silver'], correct_index: 3 }, { user_id: 17, role: 'HOST' }))
    .rejects.toMatchObject({ status: 400, code: 'QUESTION_MUST_HAVE_ONE_CORRECT' });
  expect(sequelize.transaction).not.toHaveBeenCalled();
  expect(questions.create).not.toHaveBeenCalled();
});
