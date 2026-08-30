// Quick local check of the active embedding provider — no database needed.
// Verifies your provider config (Ollama or HuggingFace) actually returns a
// vector of the expected dimension. Great for testing an HF key before deploy.
//
//   npm run embeddings:check                 # embeds a default sentence
//   npm run embeddings:check "custom text"   # embeds your own text
//
// Switch providers via env (e.g. in .env):
//   EMBEDDING_PROVIDER=huggingface
//   HUGGINGFACE_API_KEY=hf_xxx
//   HUGGINGFACE_MODEL=BAAI/bge-base-en-v1.5

import 'dotenv/config';
import { config } from '../config';
import { activeEmbeddingModel, embed } from '../modules/embeddings/embedding.provider';

async function main(): Promise<void> {
  const sample = process.argv.slice(2).join(' ').trim() || 'hello world from DevVault';

  console.log('─── Embedding provider check ───');
  console.log(`  provider     : ${config.embeddingProvider}`);
  console.log(`  model        : ${activeEmbeddingModel()}`);
  console.log(`  expected dim : ${config.embeddingDim}`);
  if (config.embeddingProvider === 'huggingface') {
    console.log(`  endpoint     : ${config.huggingfaceApiUrl}/${config.huggingfaceModel}`);
    console.log(`  api key set  : ${config.huggingfaceApiKey ? 'yes' : 'NO (set HUGGINGFACE_API_KEY)'}`);
  } else {
    console.log(`  endpoint     : ${config.ollamaBaseUrl}`);
  }
  console.log(`  text         : "${sample}"`);
  console.log('');

  const started = Date.now();
  const vector = await embed(sample);
  const ms = Date.now() - started;

  const preview = vector
    .slice(0, 5)
    .map((n) => n.toFixed(4))
    .join(', ');

  console.log(`✔ got a ${vector.length}-dim vector in ${ms}ms`);
  console.log(`  sample values: [${preview}, …]`);

  if (vector.length !== config.embeddingDim) {
    console.error(
      `✖ dimension mismatch: got ${vector.length}, expected ${config.embeddingDim}. ` +
        `Pick a model that outputs ${config.embeddingDim}-dim vectors, or change EMBEDDING_DIM ` +
        `(which requires re-creating the pgvector column).`,
    );
    process.exit(1);
  }

  console.log('✔ dimension matches EMBEDDING_DIM — provider is good to go.');
}

main().catch((err) => {
  console.error(`✖ ${(err as Error).message}`);
  process.exit(1);
});
