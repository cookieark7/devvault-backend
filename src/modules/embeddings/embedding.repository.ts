// Raw-SQL access to the `resource_embeddings` table. The `embedding` column is
// a pgvector Unsupported type in Prisma, so it can only be read/written via raw
// queries. Vectors are passed as pgvector text literals cast with `::vector`.

import { prisma } from '../../config/database';
import type { ResourceType } from './embedding.text';

export interface KnnHit {
  resourceType: ResourceType;
  resourceId: string;
  similarity: number;
}

const toVectorLiteral = (vector: number[]): string => `[${vector.join(',')}]`;

export const embeddingRepository = {
  async upsert(
    resourceType: ResourceType,
    resourceId: string,
    userId: string,
    model: string,
    content: string,
    vector: number[],
  ): Promise<void> {
    await prisma.$executeRawUnsafe(
      `INSERT INTO resource_embeddings
         (id, resource_type, resource_id, user_id, model, content, embedding, created_at, updated_at)
       VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6::vector, now(), now())
       ON CONFLICT (resource_type, resource_id) DO UPDATE SET
         user_id    = EXCLUDED.user_id,
         model      = EXCLUDED.model,
         content    = EXCLUDED.content,
         embedding  = EXCLUDED.embedding,
         updated_at = now()`,
      resourceType,
      resourceId,
      userId,
      model,
      content,
      toVectorLiteral(vector),
    );
  },

  async remove(resourceType: ResourceType, resourceId: string): Promise<void> {
    await prisma.$executeRawUnsafe(
      `DELETE FROM resource_embeddings WHERE resource_type = $1 AND resource_id = $2`,
      resourceType,
      resourceId,
    );
  },

  /** K-nearest-neighbour search by cosine distance, scoped to a user. */
  async knn(
    userId: string,
    vector: number[],
    limit: number,
    types?: ResourceType[],
  ): Promise<KnnHit[]> {
    const lit = toVectorLiteral(vector);

    if (types && types.length > 0) {
      return prisma.$queryRawUnsafe<KnnHit[]>(
        `SELECT resource_type AS "resourceType",
                resource_id   AS "resourceId",
                1 - (embedding <=> $1::vector) AS similarity
         FROM resource_embeddings
         WHERE user_id = $2 AND resource_type = ANY($3)
         ORDER BY embedding <=> $1::vector
         LIMIT $4`,
        lit,
        userId,
        types,
        limit,
      );
    }

    return prisma.$queryRawUnsafe<KnnHit[]>(
      `SELECT resource_type AS "resourceType",
              resource_id   AS "resourceId",
              1 - (embedding <=> $1::vector) AS similarity
       FROM resource_embeddings
       WHERE user_id = $2
       ORDER BY embedding <=> $1::vector
       LIMIT $3`,
      lit,
      userId,
      limit,
    );
  },
};
