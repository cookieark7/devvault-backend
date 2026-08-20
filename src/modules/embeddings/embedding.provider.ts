// Ollama embedding provider. Uses Node's built-in fetch (Node 18+/24) — no SDK.
// Model: nomic-embed-text (768-dim) by default; configurable via env.

import { config } from '../../config';

export class EmbeddingProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EmbeddingProviderError';
  }
}

const REQUEST_TIMEOUT_MS = 30_000;

/**
 * Embed a single piece of text into a vector.
 * Throws EmbeddingProviderError if Ollama is unreachable, errors, or returns a
 * vector whose dimension doesn't match config.embeddingDim.
 */
export async function embed(text: string): Promise<number[]> {
  const url = `${config.ollamaBaseUrl.replace(/\/$/, '')}/api/embeddings`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: config.embeddingModel, prompt: text }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    throw new EmbeddingProviderError(
      `Ollama unreachable at ${url} (is \`ollama serve\` running?): ${(err as Error).message}`,
    );
  }

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new EmbeddingProviderError(
      `Ollama returned ${res.status} for model "${config.embeddingModel}": ${body.slice(0, 200)}`,
    );
  }

  const data = (await res.json()) as { embedding?: unknown };
  const vector = data.embedding;

  if (!Array.isArray(vector) || vector.length === 0) {
    throw new EmbeddingProviderError('Ollama response did not include an embedding array.');
  }

  if (vector.length !== config.embeddingDim) {
    throw new EmbeddingProviderError(
      `Embedding dimension mismatch: got ${vector.length}, expected ${config.embeddingDim}. ` +
        `Is EMBEDDING_MODEL="${config.embeddingModel}" the right model?`,
    );
  }

  return vector as number[];
}

/** Lightweight readiness probe — returns the embedding dimension or throws. */
export async function embeddingHealthCheck(): Promise<number> {
  const vector = await embed('healthcheck');
  return vector.length;
}
