const { matchedData } = require('express-validator');
const authService = require('../services/auth.service');
const { unauthorized } = require('../errors/app-error');

// What a client is allowed to see of an account: never the password hash.
function toJson(user) {
  return {
    user_id: user.user_id,
    school_id: user.school_id,
    username: user.username,
    full_name: user.full_name,
    email: user.email,
    role: user.role,
  };
}

async function register(req, res) {
  const data = matchedData(req, { locations: ['body'] });
  const user = await authService.register(data);
  res.status(201).json({ user: toJson(user) });
}

async function login(req, res) {
  const data = matchedData(req, { locations: ['body'] });
  const result = await authService.login(data.school_id, data.password);
  res.status(200).json({
    token: result.token,
    token_type: result.token_type,
    expires_in: result.expires_in,
    user: toJson(result.user),
  });
}

async function me(req, res) {
  if (!req.user) {
    throw unauthorized('Log in first: send the header Authorization: Bearer <token>.');
  }
  res.status(200).json({ user: toJson(req.account) });
}

module.exports = { register, login, me };
