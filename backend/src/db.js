const { Pool } = require('pg');

/**
 * PostgreSQL connection pool.
 *
 * Configure via environment variables:
 *   PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD
 *
 * Or edit the defaults below to match your local setup.
 */
const pool = new Pool({
  host: process.env.PGHOST || 'localhost',
  port: parseInt(process.env.PGPORT, 10) || 5432,
  database: process.env.PGDATABASE || 'perfume_db',
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || '',

  // ── Pool tuning ──────────────────────────────────────────
  max: 20, // max simultaneous connections
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle client:', err);
  process.exit(-1);
});

module.exports = pool;
