'use strict';

/** M1: the Week 12 user model tracks created_at, but the Week 11 users table
 *  was created with timestamps: false. Add the column so the model matches
 *  the table (a model never changes the table; a migration does). */
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('users', 'created_at', {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('users', 'created_at');
  },
};
