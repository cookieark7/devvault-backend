import { createServer } from 'http';
import { config } from './config';
import { prisma } from './config/database';
import { createApp } from './app';
import { syncService } from './modules/projects/sync.service';

const app = createApp();
const server = createServer(app);

const startServer = async (): Promise<void> => {
  await prisma.$connect();

  server.listen(config.port, () => {
    console.log(`Server running on port ${config.port}`);
  });

  // Optionally mirror the knowledge hub on boot. Best-effort: never crash the
  // server if the tables aren't migrated yet or KNOWLEDGE_ROOT is missing.
  if (config.knowledgeSyncOnBoot) {
    syncService
      .sync()
      .then((summary) => {
        if (summary.ok) {
          console.log(`[hub] Synced ${summary.projects.length} project(s) from ${summary.root}`);
        } else {
          console.warn(`[hub] Sync skipped: ${summary.message}`);
        }
      })
      .catch((err) => console.warn('[hub] Boot sync failed:', (err as Error).message));
  }
};

const shutdown = async (signal: string): Promise<void> => {
  console.log(`Received ${signal}. Shutting down gracefully...`);

  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

void startServer();
