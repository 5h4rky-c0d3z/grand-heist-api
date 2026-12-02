jest.mock('../../src/repositories/user.repository', () => ({ findForLogin: jest.fn() }));
jest.mock('../../src/security/password', () => ({ matches: jest.fn() }));
jest.mock('../../src/security/token', () => ({ issue: jest.fn() }));

const userRepository = require('../../src/repositories/user.repository');
const password = require('../../src/security/password');
const token = require('../../src/security/token');
const { login } = require('../../src/services/auth.service');

test('wrong passwords and unknown accounts yield the same public error', async () => {
  const storedHash = 'stub-hash';
  userRepository.findForLogin.mockResolvedValueOnce({ password_hash: storedHash }).mockResolvedValueOnce(null);
  password.matches.mockResolvedValue(false);
  const failures = await Promise.allSettled([
    login('2099-8100', 'wrong-password'),
    login('2099-8101', 'wrong-password'),
  ]);

  const expected = {
    status: 401,
    code: 'INVALID_CREDENTIALS',
    message: 'The school ID or password is incorrect.',
  };
  for (const failure of failures) {
    expect(failure.status).toBe('rejected');
    expect(failure.reason).toMatchObject(expected);
  }
  expect(password.matches).toHaveBeenCalledWith('wrong-password', storedHash);
  expect(password.matches).toHaveBeenCalledWith('wrong-password', null);
  expect(token.issue).not.toHaveBeenCalled();
});
