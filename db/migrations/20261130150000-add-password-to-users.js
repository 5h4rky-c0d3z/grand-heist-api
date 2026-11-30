'use strict';

/** M1: allow users to have no password hash yet (accounts are created without one
 *  until they set/are given a password). The column already exists from Week 11;
 *  this migration only relaxes the NOT NULL rule and sizes it for a bcrypt hash. */
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('users', 'password_hash', {
      type: Sequelize.STRING(60),
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('users', 'password_hash', {
      type: Sequelize.STRING(255),
      allowNull: false,
    });
  },
};
