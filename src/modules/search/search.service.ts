import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { BadRequestError } from '../../common/errors';
import { embeddingService } from '../embeddings/embedding.service';
import { ResourceType } from '../embeddings/embedding.text';

const FE_TO_RESOURCE_TYPE: Record<string, ResourceType> = {
  snippet: 'SNIPPET',
  bookmark: 'BOOKMARK',
  note: 'NOTE',
  command: 'COMMAND',
  prompt: 'PROMPT',
  project_doc: 'PROJECT_DOC',
};

// Parse a `types=snippet,note` filter into ResourceType[] (undefined = all types).
const parseTypes = (param?: string): ResourceType[] | undefined => {
  if (!param) return undefined;
  const types = param
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .map((s) => FE_TO_RESOURCE_TYPE[s])
    .filter(Boolean) as ResourceType[];
  return types.length > 0 ? types : undefined;
};

export const searchService = {
  // Semantic (vector) search across the whole vault via pgvector + Ollama.
  async semanticSearch(userId: string, query: string, limit: number, typesParam?: string) {
    if (!query) throw new BadRequestError('Search query is required.');
    return embeddingService.semanticSearch(userId, query, limit, parseTypes(typesParam));
  },

  async searchAll(userId: string, query: string, limit: number) {
    if (!query) throw new BadRequestError('Search query is required.');

    const [snippets, commands, prompts, bookmarks, notes] = await Promise.all([
      prisma.snippet.findMany({
        where: {
          userId,
          OR: [
            { title: { contains: query, mode: 'insensitive' } },
            { code: { contains: query, mode: 'insensitive' } },
            { description: { contains: query, mode: 'insensitive' } },
          ],
        },
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.command.findMany({
        where: {
          userId,
          OR: [
            { title: { contains: query, mode: 'insensitive' } },
            { command: { contains: query, mode: 'insensitive' } },
            { description: { contains: query, mode: 'insensitive' } },
          ],
        },
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.prompt.findMany({
        where: {
          userId,
          OR: [
            { title: { contains: query, mode: 'insensitive' } },
            { content: { contains: query, mode: 'insensitive' } },
            { useCase: { contains: query, mode: 'insensitive' } },
          ],
        },
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.bookmark.findMany({
        where: {
          userId,
          OR: [
            { title: { contains: query, mode: 'insensitive' } },
            { url: { contains: query, mode: 'insensitive' } },
            { description: { contains: query, mode: 'insensitive' } },
          ],
        },
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.note.findMany({
        where: {
          userId,
          OR: [
            { title: { contains: query, mode: 'insensitive' } },
            { content: { contains: query, mode: 'insensitive' } },
          ],
        },
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const items = [
      ...snippets.map(s => ({ ...s, type: 'snippet' })),
      ...commands.map(c => ({ ...c, type: 'cmd' })),
      ...prompts.map(p => ({ ...p, type: 'prompt' })),
      ...bookmarks.map(b => ({ ...b, type: 'bookmark' })),
      ...notes.map(n => ({ ...n, type: 'note' })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return items.slice(0, limit);
  },

  async getHistory(userId: string, limit: number) {
    const [snippets, commands, prompts, bookmarks, notes] = await Promise.all([
      prisma.snippet.findMany({ where: { userId }, take: limit, orderBy: { createdAt: 'desc' } }),
      prisma.command.findMany({ where: { userId }, take: limit, orderBy: { createdAt: 'desc' } }),
      prisma.prompt.findMany({ where: { userId }, take: limit, orderBy: { createdAt: 'desc' } }),
      prisma.bookmark.findMany({ where: { userId }, take: limit, orderBy: { createdAt: 'desc' } }),
      prisma.note.findMany({ where: { userId }, take: limit, orderBy: { createdAt: 'desc' } }),
    ]);

    const items = [
      ...snippets.map(s => ({ ...s, type: 'snippet' })),
      ...commands.map(c => ({ ...c, type: 'cmd' })),
      ...prompts.map(p => ({ ...p, type: 'prompt' })),
      ...bookmarks.map(b => ({ ...b, type: 'bookmark' })),
      ...notes.map(n => ({ ...n, type: 'note' })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return items.slice(0, limit);
  },
};
