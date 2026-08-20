-- Enable pgvector (requires the extension to be installed on the server:
--   brew install pgvector && brew services restart postgresql@14)
CREATE EXTENSION IF NOT EXISTS vector;

-- CreateTable
CREATE TABLE "resource_embeddings" (
    "id" TEXT NOT NULL,
    "resource_type" TEXT NOT NULL,
    "resource_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "embedding" vector(768) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "resource_embeddings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "resource_embeddings_resource_type_resource_id_key" ON "resource_embeddings"("resource_type", "resource_id");

-- CreateIndex
CREATE INDEX "resource_embeddings_user_id_idx" ON "resource_embeddings"("user_id");

-- Approximate-nearest-neighbour index for cosine similarity search.
-- HNSW gives good recall/latency; built after the table so backfill inserts are indexed.
CREATE INDEX "resource_embeddings_embedding_idx" ON "resource_embeddings" USING hnsw ("embedding" vector_cosine_ops);
