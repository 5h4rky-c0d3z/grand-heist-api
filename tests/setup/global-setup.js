// Rebuild the suffixed PostgreSQL database once before the HTTP suites.
const { execFileSync } = require('node:child_process');
const path = require('node:path');

module.exports = async () => {
  process.env.NODE_ENV = 'test';
  const { nodeEnv, db } = require('../../src/config/env');
  if (nodeEnv !== 'test' || !db.name.endsWith('_test')) {
    throw new Error('Refusing to rebuild a database outside the Jest test configuration.');
  }

  const cli = require.resolve('sequelize-cli/lib/sequelize');
  const cwd = path.resolve(__dirname, '../..');
  const run = (...args) => execFileSync(process.execPath, args, {
    cwd,
    env: { ...process.env, NODE_ENV: 'test' },
    encoding: 'utf8',
    stdio: 'pipe',
  });

  try {
    run(cli, 'db:create');
  } catch (error) {
    if (!/already exists/i.test(error.stderr || '')) throw error;
  }

  run('scripts/db-wipe.js');
  run(cli, 'db:migrate');
  run(cli, 'db:seed:all');
};
