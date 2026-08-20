import { Prisma, Visibility } from '@prisma/client';
import { AppError, BadRequestError, NotFoundError } from '../../common/errors';
import { embeddingService } from '../embeddings/embedding.service';
import { snippetRepository } from './snippet.repository';
import {
  CreateSnippetInput,
  SnippetListResponse,
  SnippetQuery,
  SnippetResponse,
  UpdateSnippetInput,
} from './snippet.types';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const getPagination = (query: SnippetQuery): { page: number; limit: number } => {
  const page = query.page ?? DEFAULT_PAGE;
  const limit = query.limit ?? DEFAULT_LIMIT;

  if (page < 1 || !Number.isInteger(page)) {
    throw new BadRequestError('Query param page must be a positive integer.');
  }

  if (limit < 1 || limit > MAX_LIMIT || !Number.isInteger(limit)) {
    throw new BadRequestError(`Query param limit must be an integer between 1 and ${MAX_LIMIT}.`);
  }

  return { page, limit };
};

const parseVisibility = (value: Visibility | undefined): Visibility | undefined => {
  if (!value) {
    return undefined;
  }

  if (!Object.values(Visibility).includes(value)) {
    throw new BadRequestError('visibility is invalid.');
  }

  return value;
};

const validateCreateInput = (input: CreateSnippetInput): void => {
  if (!input.title?.trim()) {
    throw new BadRequestError('title is required.');
  }

  if (!input.code?.trim()) {
    throw new BadRequestError('code is required.');
  }

  if (!input.language?.trim()) {
    throw new BadRequestError('language is required.');
  }

  parseVisibility(input.visibility);
};

const validateUpdateInput = (input: UpdateSnippetInput): void => {
  if (Object.keys(input).length === 0) {
    throw new BadRequestError('At least one field is required to update.');
  }

  if (input.visibility) {
    parseVisibility(input.visibility);
  }
};

const buildWhereClause = (query: SnippetQuery): Prisma.SnippetWhereInput => {
  const where: Prisma.SnippetWhereInput = {};

  if (query.userId?.trim()) {
    where.userId = query.userId.trim();
  }

  if (query.language?.trim()) {
    where.language = query.language.trim();
  }

  if (query.visibility) {
    where.visibility = parseVisibility(query.visibility);
  }

  if (query.search?.trim()) {
    const search = query.search.trim();
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
      { code: { contains: search, mode: 'insensitive' } },
    ];
  }

  return where;
};

export const snippetService = {
  async list(query: SnippetQuery): Promise<SnippetListResponse> {
    const { page, limit } = getPagination(query);
    const skip = (page - 1) * limit;
    const where = buildWhereClause(query);

    const [items, total] = await Promise.all([
      snippetRepository.findMany(skip, limit, where),
      snippetRepository.count(where),
    ]);

    return { items, page, limit, total };
  },

  async getById(id: string): Promise<SnippetResponse> {
    if (!id) {
      throw new BadRequestError('id parameter is required.');
    }

    const snippet = await snippetRepository.findById(id);
    if (!snippet) {
      throw new NotFoundError('Snippet not found.');
    }

    return snippet;
  },

  async create(input: CreateSnippetInput, actorUserId: string): Promise<SnippetResponse> {
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    validateCreateInput(input);

    const payload: Prisma.SnippetCreateInput = {
      title: input.title.trim(),
      description: input.description?.trim() || null,
      code: input.code,
      language: input.language.trim(),
      visibility: input.visibility ?? Visibility.PRIVATE,
      isPinned: input.isPinned ?? false,
      user: { connect: { id: actorUserId } },
      ...(input.collectionId?.trim()
        ? { collection: { connect: { id: input.collectionId.trim() } } }
        : {}),
      ...(input.tags && input.tags.length > 0
        ? {
            tags: {
              create: input.tags.map((tagStr) => ({
                tag: {
                  connectOrCreate: {
                    where: { userId_name: { userId: actorUserId, name: tagStr.trim() } },
                    create: { name: tagStr.trim(), user: { connect: { id: actorUserId } } },
                  },
                },
              })),
            },
          }
        : {}),
    };

    const created = await snippetRepository.create(payload);
    await embeddingService.indexResource('SNIPPET', created, actorUserId);
    return created;
  },

  async update(id: string, input: UpdateSnippetInput, actorUserId: string): Promise<SnippetResponse> {
    if (!id) {
      throw new BadRequestError('id parameter is required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    const existing = await snippetRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Snippet not found.');
    }
    if (existing.userId !== actorUserId) {
      throw new AppError('Forbidden: you cannot modify this snippet.', 403);
    }

    validateUpdateInput(input);

    const payload: Prisma.SnippetUpdateInput = {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description?.trim() || null } : {}),
      ...(input.code !== undefined ? { code: input.code } : {}),
      ...(input.language !== undefined ? { language: input.language.trim() } : {}),
      ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
      ...(input.isPinned !== undefined ? { isPinned: input.isPinned } : {}),
      ...(input.collectionId !== undefined
        ? input.collectionId
          ? { collection: { connect: { id: input.collectionId.trim() } } }
          : { collection: { disconnect: true } }
        : {}),
      ...(input.tags !== undefined
        ? {
            tags: {
              deleteMany: {},
              create: input.tags.map((tagStr) => ({
                tag: {
                  connectOrCreate: {
                    where: { userId_name: { userId: actorUserId, name: tagStr.trim() } },
                    create: { name: tagStr.trim(), user: { connect: { id: actorUserId } } },
                  },
                },
              })),
            },
          }
        : {}),
    };

    const updated = await snippetRepository.updateById(id, payload);
    await embeddingService.indexResource('SNIPPET', updated, actorUserId);
    return updated;
  },

  async remove(id: string, actorUserId: string): Promise<void> {
    if (!id) {
      throw new BadRequestError('id parameter is required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    const existing = await snippetRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Snippet not found.');
    }
    if (existing.userId !== actorUserId) {
      throw new AppError('Forbidden: you cannot delete this snippet.', 403);
    }

    await snippetRepository.deleteById(id);
    await embeddingService.removeResource('SNIPPET', id);
  },
};
