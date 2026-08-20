import 'dotenv/config';
import path from 'node:path';

const parseBool = (value: string | undefined): boolean =>
  value === 'true' || value === '1' || value === 'yes';

const parsePort = (value: string | undefined): number => {
  if (!value) {
    return 4000;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error('Invalid PORT value in environment');
  }

  return parsed;
};

const parsePositiveInteger = (value: string | undefined, fallback: number): number => {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error('Invalid positive integer in environment config');
  }

  return parsed;
};

const requireEnv = (value: string | undefined, key: string): string => {
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value;
};

const parseCsv = (value: string | undefined): string[] => {
  if (!value) {
    return [];
  }

  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

export const config = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parsePort(process.env.PORT),
  databaseUrl: process.env.DATABASE_URL,
  jwtAccessSecret: requireEnv(process.env.JWT_ACCESS_SECRET, 'JWT_ACCESS_SECRET'),
  jwtRefreshSecret: requireEnv(process.env.JWT_REFRESH_SECRET, 'JWT_REFRESH_SECRET'),
  jwtAccessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
  jwtRefreshTtl: process.env.JWT_REFRESH_TTL ?? '7d',
  bcryptSaltRounds: parsePositiveInteger(process.env.BCRYPT_SALT_ROUNDS, 10),
  corsOrigins: parseCsv(process.env.CORS_ORIGIN),
  // Embeddings / semantic search (Ollama)
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434',
  embeddingModel: process.env.EMBEDDING_MODEL ?? 'nomic-embed-text',
  embeddingDim: parsePositiveInteger(process.env.EMBEDDING_DIM, 768),
  // Knowledge hub (filesystem-synced markdown). KNOWLEDGE_ROOT is the folder of
  // per-project subdirectories; each subdirectory becomes a Project.
  knowledgeRoot: process.env.KNOWLEDGE_ROOT ?? path.resolve(process.cwd(), '../knowledge'),
  knowledgeOwnerEmail: process.env.KNOWLEDGE_OWNER_EMAIL,
  knowledgeSyncOnBoot: parseBool(process.env.KNOWLEDGE_SYNC_ON_BOOT),
};
