const { Op } = require('sequelize');
const { QuestionSet, GameSession } = require('../models');
const { toOffset } = require('../utils/paginate');

// A host sees only their own sets, paged, filtered and allow-listed sorted.
async function findAllByHost(hostId, { page, limit, sort, q } = {}) {
  const where = { host_id: hostId };
  if (q) {
    where.title = { [Op.iLike]: `%${q}%` };
  }
  const order = sort ? [[sort, 'ASC']] : [['set_id', 'ASC']];
  const { rows, count } = await QuestionSet.findAndCountAll({
    where,
    order,
    limit: limit ? parseInt(limit, 10) : undefined,
    offset: limit && page ? (parseInt(page, 10) - 1) * parseInt(limit, 10) : 0,
  });
  return { rows, count };
}

// The admin sees every set, paged, filtered and allow-listed sorted.
async function findAll({ page, limit, sort, q } = {}) {
  const where = {};
  if (q) {
    where.title = { [Op.iLike]: `%${q}%` };
  }
  const order = sort ? [[sort, 'ASC']] : [['set_id', 'ASC']];
  const { rows, count } = await QuestionSet.findAndCountAll({
    where,
    order,
    limit: limit ? parseInt(limit, 10) : undefined,
    offset: limit && page ? (parseInt(page, 10) - 1) * parseInt(limit, 10) : 0,
  });
  return { rows, count };
}

// A row, or null. Options may include `include` for eager loading.
function findById(id, options = {}) {
  return QuestionSet.findByPk(id, options);
}

// How many games reference this set (used to freeze a set in use).
async function countSessions(setId) {
  const count = await GameSession.count({ where: { set_id: setId } });
  return count;
}

function create(data, options) {
  return QuestionSet.create(data, options);
}

function update(questionSet, changes) {
  return questionSet.update(changes);
}

function remove(questionSet) {
  return questionSet.destroy();
}

module.exports = {
  findAllByHost,
  findAll,
  findById,
  countSessions,
  create,
  update,
  remove,
};
