import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { config } from './index';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

const createClient = (): PrismaClient => {
  if (!config.databaseUrl) {
    throw new Error('DATABASE_URL is required to initialize Prisma client.');
  }

  const adapter = new PrismaPg({ connectionString: config.databaseUrl });
  return new PrismaClient({ adapter });
};

export const prisma = globalForPrisma.prisma ?? createClient();

if (config.nodeEnv !== 'production') {
  globalForPrisma.prisma = prisma;
}
