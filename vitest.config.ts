import { defineConfig } from 'vitest/config';

// Tests run against a dedicated `devvault_test` database (created + migrated by
// tests/setup/globalSetup.ts). test.env is applied before any module loads, and
// dotenv (loaded by src/config) does not override already-set vars, so these win.
export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['./tests/setup/globalSetup.ts'],
    include: ['tests/**/*.test.ts'],
    fileParallelism: false, // shared test DB — run files serially
    hookTimeout: 120_000,
    testTimeout: 60_000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://cookie@localhost:5432/devvault_test',
      JWT_ACCESS_SECRET: 'test-access-secret',
      JWT_REFRESH_SECRET: 'test-refresh-secret',
      JWT_ACCESS_TTL: '15m',
      JWT_REFRESH_TTL: '7d',
      BCRYPT_SALT_ROUNDS: '4',
      CORS_ORIGIN: 'http://localhost:3000',
      OLLAMA_BASE_URL: 'http://localhost:11434',
      EMBEDDING_MODEL: 'nomic-embed-text',
      EMBEDDING_DIM: '768',
      KNOWLEDGE_ROOT: 'tests/fixtures/knowledge',
      KNOWLEDGE_OWNER_EMAIL: 'owner@test.local',
      KNOWLEDGE_SYNC_ON_BOOT: 'false',
    },
  },
});
