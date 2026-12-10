import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function runMigrations(existingPool = null) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!existingPool && !databaseUrl) {
    console.log('[vouchdrop-migrate] DATABASE_URL not configured; skipping PostgreSQL migration.');
    return { skipped: true };
  }

  const sql = await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8');
  const pool =
    existingPool ||
    new pg.Pool({
      connectionString: databaseUrl,
      ssl: process.env.PGSSLMODE === 'disable' ? false : process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : undefined
    });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
    console.log('[vouchdrop-migrate] Schema verified and up to date.');
    return { skipped: false, ok: true };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    if (!existingPool) await pool.end();
  }
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirect) {
  runMigrations()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[vouchdrop-migrate] Failed:', err.message);
      process.exit(1);
    });
}
