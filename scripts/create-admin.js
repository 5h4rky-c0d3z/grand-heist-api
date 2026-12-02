// Week 14: the first ADMIN account on a server that has no seed data.
// On Render it runs on every start (see "start:render" in package.json) and does
// nothing once the account exists. It reads two settings you type in the Render
// dashboard, never in a file:  ADMIN_SCHOOL_ID  and  ADMIN_PASSWORD.
const { User, sequelize } = require('../src/models');
const password = require('../src/security/password');
const vaultTiers = require('../src/repositories/vault-tier.repository');
const { ensureEquipment } = require('../db/reference-data/equipment');

async function main() {
  await vaultTiers.ensureDefaults();
  await sequelize.transaction((transaction) => ensureEquipment(sequelize.getQueryInterface(), transaction));
  const schoolId = process.env.ADMIN_SCHOOL_ID;
  const plain = process.env.ADMIN_PASSWORD;
  if (!schoolId || !plain) {
    console.log('create-admin: ADMIN_SCHOOL_ID or ADMIN_PASSWORD is not set. Skipped.');
    return;
  }
  if (!/^\d{4}-\d{4}$/.test(schoolId)) throw new Error('ADMIN_SCHOOL_ID must look like 2099-0001.');
  if (plain.length < 12) throw new Error('ADMIN_PASSWORD must be at least 12 characters long.');
  const [admin, created] = await User.findOrCreate({
    where: { school_id: schoolId },
    defaults: {
      username: `admin-${schoolId}`,
      full_name: 'Library Administrator',
      email: `${schoolId}@admin.invalid`,
      role: 'ADMIN',
      password_hash: await password.hash(plain),
    },
  });
  if (admin.role !== 'ADMIN') {
    throw new Error('ADMIN_SCHOOL_ID is already assigned to a non-admin account.');
  }
  console.log(created ? `create-admin: created ADMIN ${schoolId}.` : `create-admin: ${schoolId} already exists.`);
}

main()
  .catch((error) => {
    console.error('create-admin failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
