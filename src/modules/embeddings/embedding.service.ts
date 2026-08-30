// Orchestrates embedding generation, storage, search and backfill.
// Indexing calls are best-effort: if Ollama is down we log and continue so the
// user's write never fails; a later `backfill` re-syncs anything missed.

import { config } from '../../config';
import { prisma } from '../../config/database';
import { activeEmbeddingModel, embed } from './embedding.provider';
import { embeddingRepository } from './embedding.repository';
import { buildPreview, buildText, FE_TYPE, ResourceType } from './embedding.text';

type Row = Record<string, any>;

// Hydrate KNN hits back into full resource rows (scoped to the user).
const fetchByIds: Record<ResourceType, (ids: string[], userId: string) => Promise<Row[]>> = {
  SNIPPET: (ids, userId) => prisma.snippet.findMany({ where: { id: { in: ids }, userId } }),
  BOOKMARK: (ids, userId) => prisma.bookmark.findMany({ where: { id: { in: ids }, userId } }),
  NOTE: (ids, userId) => prisma.note.findMany({ where: { id: { in: ids }, userId } }),
  COMMAND: (ids, userId) => prisma.command.findMany({ where: { id: { in: ids }, userId } }),
  PROMPT: (ids, userId) => prisma.prompt.findMany({ where: { id: { in: ids }, userId } }),
  PROJECT_DOC: async () => [], // wired in Phase 3
};

// Full-table scans used by backfill.
const listAll: Record<ResourceType, () => Promise<Row[]>> = {
  SNIPPET: () => prisma.snippet.findMany(),
  BOOKMARK: () => prisma.bookmark.findMany(),
  NOTE: () => prisma.note.findMany(),
  COMMAND: () => prisma.command.findMany(),
  PROMPT: () => prisma.prompt.findMany(),
  PROJECT_DOC: async () => [], // wired in Phase 3
};

export interface SemanticResult {
  id: string;
  type: string;
  title: string;
  preview: string;
  language?: string;
  url?: string;
  tags: unknown[];
  similarity: number;
  createdAt: Date;
}

export interface SemanticResponse {
  results: SemanticResult[];
  query: string;
  total: number;
  searchType: 'semantic';
}

export interface BackfillSummary {
  [type: string]: { indexed: number; failed: number; total: number };
}

export const embeddingService = {
  /** Embed + upsert a single resource. Returns false on any failure (never throws). */
  async indexResource(type: ResourceType, row: Row, userId: string): Promise<boolean> {
    try {
      const text = buildText[type](row);
      if (!text.trim()) return false;
      const vector = await embed(text);
      await embeddingRepository.upsert(type, row.id, userId, activeEmbeddingModel(), text, vector);
      return true;
    } catch (err) {
      console.warn(`[embeddings] failed to index ${type}:${row?.id}:`, (err as Error).message);
      return false;
    }
  },

  /** Delete a resource's embedding. Never throws. */
  async removeResource(type: ResourceType, id: string): Promise<void> {
    try {
      await embeddingRepository.remove(type, id);
    } catch (err) {
      console.warn(`[embeddings] failed to remove ${type}:${id}:`, (err as Error).message);
    }
  },

  /** Semantic (vector) search across the user's vault. */
  async semanticSearch(
    userId: string,
    query: string,
    limit: number,
    types?: ResourceType[],
  ): Promise<SemanticResponse> {
    const q = query.trim();
    if (!q) return { results: [], query: q, total: 0, searchType: 'semantic' };

    const vector = await embed(q);
    const hits = await embeddingRepository.knn(userId, vector, limit, types);
    if (hits.length === 0) return { results: [], query: q, total: 0, searchType: 'semantic' };

    const idsByType = new Map<ResourceType, string[]>();
    for (const hit of hits) {
      const arr = idsByType.get(hit.resourceType) ?? [];
      arr.push(hit.resourceId);
      idsByType.set(hit.resourceType, arr);
    }

    const rowMaps = new Map<ResourceType, Map<string, Row>>();
    await Promise.all(
      [...idsByType.entries()].map(async ([type, ids]) => {
        const rows = await fetchByIds[type](ids, userId);
        rowMaps.set(type, new Map(rows.map((r) => [r.id, r])));
      }),
    );

    const results: SemanticResult[] = [];
    for (const hit of hits) {
      const row = rowMaps.get(hit.resourceType)?.get(hit.resourceId);
      if (!row) continue; // resource deleted but embedding lingered
      results.push({
        id: row.id,
        type: FE_TYPE[hit.resourceType],
        title: row.title,
        preview: buildPreview[hit.resourceType](row),
        language: row.language,
        url: row.url,
        tags: [],
        similarity: Number(hit.similarity),
        createdAt: row.createdAt,
      });
    }

    return { results, query: q, total: results.length, searchType: 'semantic' };
  },

  /** (Re)embed every existing row. Used by the backfill script. */
  async backfill(types?: ResourceType[]): Promise<BackfillSummary> {
    const targetTypes = types ?? (['SNIPPET', 'BOOKMARK', 'NOTE', 'COMMAND', 'PROMPT'] as ResourceType[]);
    const summary: BackfillSummary = {};

    for (const type of targetTypes) {
      const rows = await listAll[type]();
      let indexed = 0;
      let failed = 0;
      for (const row of rows) {
        const ok = await this.indexResource(type, row, row.userId);
        if (ok) indexed += 1;
        else failed += 1;
      }
      summary[type] = { indexed, failed, total: rows.length };
    }

    return summary;
  },
};
