// One-off backfill: (re)embed every existing resource into resource_embeddings.
// Run once after installing pgvector and pulling the embedding model:
//   npm run embeddings:backfill
// Safe to re-run — upserts by (resource_type, resource_id).

import 'dotenv/config';
import { config } from '../config';
import { prisma } from '../config/database';
import { embeddingHealthCheck } from '../modules/embeddings/embedding.provider';
import { embeddingService } from '../modules/embeddings/embedding.service';

async function main(): Promise<void> {
  console.log(
    `[backfill] Ollama=${config.ollamaBaseUrl} model="${config.embeddingModel}" dim=${config.embeddingDim}`,
  );

  // Fail fast if Ollama / the model isn't available, rather than looping through
  // hundreds of rows that would each fail.
  try {
    const dim = await embeddingHealthCheck();
    console.log(`[backfill] Ollama reachable — embedding dimension ${dim}.`);
  } catch (err) {
    console.error(`[backfill] Preflight failed: ${(err as Error).message}`);
    console.error('[backfill] Ensure `ollama serve` is running and `ollama pull nomic-embed-text` has completed.');
    process.exit(1);
  }

  const started = Date.now();
  const summary = await embeddingService.backfill();
  const seconds = ((Date.now() - started) / 1000).toFixed(1);

  console.log(`[backfill] Completed in ${seconds}s:`);
  console.table(summary);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
