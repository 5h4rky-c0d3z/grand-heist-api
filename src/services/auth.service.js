const { randomBytes } = require('node:crypto');
const userRepository = require('../repositories/user.repository');
const password = require('../security/password');
const token = require('../security/token');
const env = require('../config/env');
const { conflict, unauthorized } = require('../errors/app-error');

// Rule: registration always creates a PLAYER. A client can never choose its
// own role - role comes from matchedData, and register validates no role field.
async function register(data) {
  if (await userRepository.findBySchoolId(data.school_id)) {
    throw conflict('SCHOOL_ID_TAKEN', 'An account with this school ID already exists.');
  }
  if (await userRepository.findByEmail(data.email)) {
    throw conflict('EMAIL_TAKEN', 'An account with this email already exists.');
  }
  return userRepository.create({
    school_id: data.school_id,
    username: data.username ?? `player-${randomBytes(8).toString('hex')}`,
    full_name: data.full_name,
    email: data.email,
    role: 'PLAYER',
    password_hash: await password.hash(data.password),
  });
}

// Enumeration: unknown school ID and wrong password throw the same error,
// with a dummy hash that equalises the timing for accounts that do not exist.
async function login(schoolId, plainPassword) {
  const user = await userRepository.findForLogin(schoolId);
  const ok = await password.matches(plainPassword, user ? user.password_hash : null);
  if (!ok) {
    throw unauthorized('The school ID or password is incorrect.', 'INVALID_CREDENTIALS');
  }
  const accessToken = token.issue(user);
  return {
    token: accessToken,
    token_type: 'Bearer',
    expires_in: env.jwt.expiresIn,
    user,
  };
}

module.exports = { register, login };
