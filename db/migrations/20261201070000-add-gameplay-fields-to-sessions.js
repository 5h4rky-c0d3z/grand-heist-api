'use strict';

/** M3: add current_position and question_started_at to sessions for gameplay. */
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('sessions', 'current_position', {
      type: Sequelize.SMALLINT,
      allowNull: false,
      defaultValue: 0,
    });
    await queryInterface.addColumn('sessions', 'question_started_at', {
      type: Sequelize.DATE,
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('sessions', 'question_started_at');
    await queryInterface.removeColumn('sessions', 'current_position');
  },
};
