const userRepository = require('../repositories/user.repository');
const { conflict, notFound } = require('../errors/app-error');

async function list() {
  return userRepository.findAll();
}

// Rule: an admin may not change their own role (they could lock themselves out).
async function changeRole(id, changes, actor) {
  const target = await userRepository.findById(id);
  if (!target) {
    throw notFound('USER_NOT_FOUND', `No account has the id ${id}.`);
  }
  if (target.user_id === actor.user_id) {
    throw conflict('CANNOT_CHANGE_OWN_ROLE', 'You cannot change your own role.');
  }
  return userRepository.update(target, { role: changes.role });
}

module.exports = { list, changeRole };
