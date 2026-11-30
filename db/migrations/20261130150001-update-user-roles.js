'use strict';

/** M1: roles are now uppercase PLAYER / HOST / ADMIN.
 *  Drops the Week 11 check constraint (host/player), uppercases existing rows,
 *  and adds a new check constraint that also admits ADMIN. */
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // 1. Remove the old check constraint.
    await queryInterface.removeConstraint('users', 'ck_users_role_host_or_player');

    // 2. Uppercase existing role values so they satisfy the new constraint.
    await queryInterface.sequelize.query(
      `UPDATE "users" SET role = 'HOST' WHERE role = 'host'`
    );
    await queryInterface.sequelize.query(
      `UPDATE "users" SET role = 'PLAYER' WHERE role = 'player'`
    );

    // 3. Add the new check constraint and update the column default.
    await queryInterface.changeColumn('users', 'role', {
      type: Sequelize.STRING(10),
      allowNull: false,
      defaultValue: 'PLAYER',
    });
    await queryInterface.addConstraint('users', {
      type: 'check',
      name: 'ck_users_role_valid',
      fields: ['role'],
      where: { role: { [Sequelize.Op.in]: ['PLAYER', 'HOST', 'ADMIN'] } },
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeConstraint('users', 'ck_users_role_valid');

    await queryInterface.sequelize.query(
      `UPDATE "users" SET role = 'host' WHERE role = 'HOST'`
    );
    await queryInterface.sequelize.query(
      `UPDATE "users" SET role = 'player' WHERE role = 'PLAYER'`
    );

    await queryInterface.changeColumn('users', 'role', {
      type: Sequelize.STRING(10),
      allowNull: false,
      defaultValue: 'player',
    });
    await queryInterface.addConstraint('users', {
      type: 'check',
      name: 'ck_users_role_host_or_player',
      fields: ['role'],
      where: { role: { [Sequelize.Op.in]: ['host', 'player'] } },
    });
  },
};
