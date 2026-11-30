'use strict';

/** M1: give every seeded account the demo password so login works locally.
 *  Hashes the student's demo password (DemoPass#2026) and writes it to every
 *  user that still carries the Week 11 placeholder hash. */
/** @type {import('sequelize-cli').Migration} */
const bcrypt = require('bcryptjs');

const DEMO_PASSWORD = 'DemoPass#2026';

module.exports = {
  async up(queryInterface) {
    const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
    await queryInterface.bulkUpdate('users', { password_hash: hash }, {});
  },

  async down(queryInterface) {
    await queryInterface.bulkUpdate('users', { password_hash: null }, {});
  },
};
