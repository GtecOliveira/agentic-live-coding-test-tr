import { readdir, readFile } from 'node:fs/promises';
import { pool } from './index';

const migrationsDir = new URL('../migrations/', import.meta.url);
const seedFile = new URL('../seed/seed.sql', import.meta.url);

await pool.query(`
  CREATE TABLE IF NOT EXISTS schema_migrations (
    name text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )
`);

const { rows: appliedRows } = await pool.query<{ name: string }>('SELECT name FROM schema_migrations');
const applied = new Set(appliedRows.map((row) => row.name));
const files = (await readdir(migrationsDir)).filter((file) => file.endsWith('.sql')).sort();

for (const file of files) {
  if (applied.has(file)) continue;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(await readFile(new URL(file, migrationsDir), 'utf8'));
    await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    await client.query('COMMIT');
    console.log(`migration aplicada: ${file}`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

const { rows } = await pool.query<{ total: number }>('SELECT count(*)::int AS total FROM companies');
if (rows[0].total === 0) {
  await pool.query(await readFile(seedFile, 'utf8'));
  console.log('dados de exemplo carregados');
}

await pool.end();
