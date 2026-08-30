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
  // Embeddings / semantic search.
  // Provider: 'ollama' (local, default) or 'huggingface' (hosted Inference API).
  embeddingProvider: (process.env.EMBEDDING_PROVIDER ?? 'ollama').toLowerCase(),
  embeddingDim: parsePositiveInteger(process.env.EMBEDDING_DIM, 768),
  // Ollama (EMBEDDING_PROVIDER=ollama)
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434',
  embeddingModel: process.env.EMBEDDING_MODEL ?? 'nomic-embed-text',
  // HuggingFace Inference API (EMBEDDING_PROVIDER=huggingface)
  huggingfaceApiKey: process.env.HUGGINGFACE_API_KEY,
  huggingfaceModel: process.env.HUGGINGFACE_MODEL ?? 'BAAI/bge-base-en-v1.5',
  // HuggingFace Inference Providers router. The classic api-inference.huggingface.co
  // host was retired; embeddings now go through router.huggingface.co.
  huggingfaceApiUrl:
    process.env.HUGGINGFACE_API_URL ?? 'https://router.huggingface.co/hf-inference/models',
  // Knowledge hub (synced markdown). Each top-level "project" (a directory on
  // disk, or a key prefix in S3) becomes a Project; its .md files become docs.
  // Backend: 'fs' (local filesystem, default) or 's3'.
  knowledgeBackend: (process.env.KNOWLEDGE_BACKEND ?? 'fs').toLowerCase(),
  // Scope: 'shared' (one hub visible to all users) or 'user' (each user sees
  // only their own docs, namespaced by an <owner>/ top-level folder).
  knowledgeScope: (process.env.KNOWLEDGE_SCOPE ?? 'shared').toLowerCase(),
  knowledgeOwnerEmail: process.env.KNOWLEDGE_OWNER_EMAIL,
  knowledgeSyncOnBoot: parseBool(process.env.KNOWLEDGE_SYNC_ON_BOOT),
  // fs backend: folder of per-project subdirectories.
  knowledgeRoot: process.env.KNOWLEDGE_ROOT ?? path.resolve(process.cwd(), '../knowledge'),
  // s3 backend: bucket + optional key prefix. Region/credentials resolve from
  // the environment or the EC2 instance role (never hard-code keys).
  knowledgeS3Bucket: process.env.KNOWLEDGE_S3_BUCKET,
  knowledgeS3Prefix: process.env.KNOWLEDGE_S3_PREFIX ?? '',
  awsRegion: process.env.AWS_REGION,
};
