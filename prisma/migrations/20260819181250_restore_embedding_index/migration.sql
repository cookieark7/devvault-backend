-- Restore the HNSW approximate-nearest-neighbour index on resource_embeddings.
-- This index is created via raw SQL (Prisma cannot represent `USING hnsw`), so
-- the schema diff drops it on unrelated migrations (it was dropped by
-- 20260819181123_add_api_keys). Re-create it here. Idempotent so it is safe on
-- databases where the index still exists.
CREATE INDEX IF NOT EXISTS "resource_embeddings_embedding_idx"
  ON "resource_embeddings" USING hnsw ("embedding" vector_cosine_ops);
