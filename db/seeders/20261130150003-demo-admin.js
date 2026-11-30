'use strict';

/** M1: bootstrap the first ADMIN account for local development.
 *  Uses the student's demo password (DemoPass#2026). On Render the real admin
 *  is created from ADMIN_SCHOOL_ID / ADMIN_PASSWORD via scripts/create-admin.js
 *  and NO seed data runs, so this seeder is development-only. */
/** @type {import('sequelize-cli').Migration} */
const bcrypt = require('bcryptjs');

const SCHOOL_ID = '2099-0008';
const USERNAME = 'admin.demo';
const EMAIL = 'admin.demo@demo.test';
const FULL_NAME = 'Admin Demo';
const DEMO_PASSWORD = 'DemoPass#2026';
const ROLE = 'ADMIN';

module.exports = {
  async up(queryInterface) {
    const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
    await queryInterface.bulkInsert('users', [
      {
        school_id: SCHOOL_ID,
        username: USERNAME,
        full_name: FULL_NAME,
        email: EMAIL,
        role: ROLE,
        password_hash: hash,
      },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('users', { school_id: SCHOOL_ID }, {});
  },
};
