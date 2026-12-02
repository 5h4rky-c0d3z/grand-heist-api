// Loads .env once and fails fast when a required key is missing.
require('dotenv').config({ quiet: true });

const nodeEnv = process.env.NODE_ENV || 'development';
const databaseUrl = process.env.DATABASE_URL?.trim();
if (nodeEnv === 'test' && databaseUrl) {
  throw new Error('Jest requires the local DB_* settings and an isolated database. Clear DATABASE_URL before testing.');
}
const REQUIRED = ['HUB_API_KEY', 'JWT_SECRET', 'CORS_ORIGINS'];
if (!databaseUrl) {
  REQUIRED.push('DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD');
}
const missing = REQUIRED.filter((key) => !process.env[key]);

if (missing.length > 0) {
  throw new Error(
    `Missing required .env keys: ${missing.join(', ')}. ` +
      'Copy .env.example to .env and fill in your own values.'
  );
}

function readDatabaseSettings() {
  if (!databaseUrl) {
    return {
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),
      name: nodeEnv === 'test' ? `${process.env.DB_NAME}_test` : process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    };
  }

  try {
    const url = new URL(databaseUrl);
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname
      || !url.username || url.pathname.length < 2) {
      throw new Error('Invalid PostgreSQL URL.');
    }
    return {
      host: url.hostname.replace(/^\[|\]$/g, ''),
      port: Number(url.port || 5432),
      name: decodeURIComponent(url.pathname.slice(1)),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
    };
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL with a host, user and database.');
  }
}

module.exports = {
  nodeEnv,
  port: Number(process.env.PORT) || 3001,
  hubApiKey: process.env.HUB_API_KEY,
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  },
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || 10,
  corsOrigins: process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim())
    : [],
  db: {
    ...readDatabaseSettings(),
    ssl: process.env.DB_SSL === 'true',
  },
};
