// Creates the test database (if missing) and applies all migrations once,
// before the test run. pgvector is available on this server, so the embeddings
// migration's CREATE EXTENSION succeeds here too.
import { execSync } from 'node:child_process';
import pg from 'pg';

const TEST_DB = 'devvault_test';
const ADMIN_URL = 'postgresql://cookie@localhost:5432/postgres';
const TEST_URL = `postgresql://cookie@localhost:5432/${TEST_DB}`;

export default async function globalSetup(): Promise<void> {
  const client = new pg.Client({ connectionString: ADMIN_URL });
  await client.connect();
  const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [TEST_DB]);
  if (exists.rowCount === 0) {
    await client.query(`CREATE DATABASE ${TEST_DB}`);
  }
  await client.end();

  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: TEST_URL },
    stdio: 'inherit',
  });
}
