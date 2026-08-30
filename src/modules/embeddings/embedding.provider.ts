// Embedding provider. Pluggable via EMBEDDING_PROVIDER:
//   - "ollama"      → local Ollama server (nomic-embed-text, 768-dim by default)
//   - "huggingface" → hosted HuggingFace Inference API (bge-base-en-v1.5, 768-dim)
// Both must produce config.embeddingDim-dimensional vectors so they share the
// same pgvector column. Use ONE provider per database — vectors from different
// models are not comparable.

import { config } from '../../config';

export class EmbeddingProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EmbeddingProviderError';
  }
}

const REQUEST_TIMEOUT_MS = 30_000;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

// ─── Ollama provider ─────────────────────────────────────────────────
// (Original local provider — kept intact. Used when EMBEDDING_PROVIDER=ollama.)

async function embedViaOllama(text: string): Promise<number[]> {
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

// ─── HuggingFace Inference API provider ──────────────────────────────
// Used when EMBEDDING_PROVIDER=huggingface. POSTs to the feature-extraction
// endpoint and normalizes the response to a single pooled sentence vector.

const HF_MAX_ATTEMPTS = 4;

/** Average a list of token/row vectors into one vector (mean pooling). */
function meanPool(rows: number[][]): number[] {
  const dim = rows[0]?.length ?? 0;
  const out = new Array<number>(dim).fill(0);
  for (const row of rows) {
    for (let i = 0; i < dim; i += 1) out[i] += row[i];
  }
  for (let i = 0; i < dim; i += 1) out[i] /= rows.length;
  return out;
}

/**
 * Normalize a HuggingFace feature-extraction response to a flat vector.
 * Handles: 1-D (already pooled), 2-D ([tokens|1][dim] → mean-pool),
 * and 3-D ([1][tokens][dim] → unwrap then pool).
 */
function toVector(data: unknown): number[] {
  if (!Array.isArray(data)) {
    throw new EmbeddingProviderError('HuggingFace response was not a JSON array.');
  }
  if (typeof data[0] === 'number') {
    return data as number[];
  }
  if (Array.isArray(data[0]) && typeof (data[0] as unknown[])[0] === 'number') {
    return meanPool(data as number[][]);
  }
  if (Array.isArray(data[0]) && Array.isArray((data[0] as unknown[])[0])) {
    return toVector((data as unknown[])[0]);
  }
  throw new EmbeddingProviderError('Unexpected HuggingFace embedding response shape.');
}

async function embedViaHuggingFace(text: string): Promise<number[]> {
  if (!config.huggingfaceApiKey) {
    throw new EmbeddingProviderError(
      'HUGGINGFACE_API_KEY is not set but EMBEDDING_PROVIDER=huggingface.',
    );
  }

  // Router path for the feature-extraction (embedding) pipeline.
  const url = `${config.huggingfaceApiUrl.replace(/\/+$/, '')}/${config.huggingfaceModel}/pipeline/feature-extraction`;
  let lastError = 'unknown error';

  for (let attempt = 1; attempt <= HF_MAX_ATTEMPTS; attempt += 1) {
    let res: Response;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.huggingfaceApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ inputs: text, options: { wait_for_model: true } }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new EmbeddingProviderError(
        `HuggingFace unreachable at ${url}: ${(err as Error).message}`,
      );
    }

    // 503 = model cold-starting. Back off using the server's estimate and retry.
    if (res.status === 503) {
      const body = (await res.json().catch(() => ({}))) as {
        estimated_time?: number;
        error?: string;
      };
      lastError = body.error ?? 'model loading';
      const waitMs = Math.min(Math.ceil(body.estimated_time ?? 5) * 1000, 20_000);
      await sleep(waitMs);
      continue;
    }

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new EmbeddingProviderError(
        `HuggingFace returned ${res.status} for "${config.huggingfaceModel}": ${body.slice(0, 200)}`,
      );
    }

    const vector = toVector(await res.json());

    if (vector.length !== config.embeddingDim) {
      throw new EmbeddingProviderError(
        `Embedding dimension mismatch: got ${vector.length}, expected ${config.embeddingDim} (EMBEDDING_DIM). ` +
          `Does HUGGINGFACE_MODEL="${config.huggingfaceModel}" produce ${config.embeddingDim}-dim vectors?`,
      );
    }

    return vector;
  }

  throw new EmbeddingProviderError(
    `HuggingFace model "${config.huggingfaceModel}" did not become ready after ${HF_MAX_ATTEMPTS} attempts: ${lastError}`,
  );
}

// ─── Dispatch ────────────────────────────────────────────────────────

/** Embed a single piece of text into a vector using the configured provider. */
export async function embed(text: string): Promise<number[]> {
  if (config.embeddingProvider === 'huggingface') {
    return embedViaHuggingFace(text);
  }
  return embedViaOllama(text);
}

/** The model identifier for the active provider (stored on each embedding row). */
export function activeEmbeddingModel(): string {
  return config.embeddingProvider === 'huggingface'
    ? config.huggingfaceModel
    : config.embeddingModel;
}

/** Lightweight readiness probe — returns the embedding dimension or throws. */
export async function embeddingHealthCheck(): Promise<number> {
  const vector = await embed('healthcheck');
  return vector.length;
}
