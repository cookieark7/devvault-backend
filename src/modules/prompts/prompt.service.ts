import { Prisma, Visibility } from '@prisma/client';
import { AppError, BadRequestError, NotFoundError } from '../../common/errors';
import { embeddingService } from '../embeddings/embedding.service';
import { promptRepository } from './prompt.repository';
import {
  CreatePromptInput,
  PromptListResponse,
  PromptQuery,
  PromptResponse,
  UpdatePromptInput,
} from './prompt.types';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const getPagination = (query: PromptQuery): { page: number; limit: number } => {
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
  if (!value) return undefined;
  if (!Object.values(Visibility).includes(value)) {
    throw new BadRequestError('visibility is invalid.');
  }
  return value;
};

const validateCreateInput = (input: CreatePromptInput): void => {
  if (!input.title?.trim()) {
    throw new BadRequestError('title is required.');
  }
  if (!input.content?.trim()) {
    throw new BadRequestError('content is required.');
  }
  if (!input.model?.trim()) {
    throw new BadRequestError('model is required.');
  }
  parseVisibility(input.visibility);
};

const validateUpdateInput = (input: UpdatePromptInput): void => {
  if (Object.keys(input).length === 0) {
    throw new BadRequestError('At least one field is required to update.');
  }
  if (input.visibility) parseVisibility(input.visibility);
};

const buildWhereClause = (query: PromptQuery): Prisma.PromptWhereInput => {
  const where: Prisma.PromptWhereInput = {};

  if (query.userId?.trim()) where.userId = query.userId.trim();
  if (query.model?.trim()) where.model = query.model.trim();
  if (query.visibility) where.visibility = parseVisibility(query.visibility);

  if (query.search?.trim()) {
    const search = query.search.trim();
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { content: { contains: search, mode: 'insensitive' } },
      { useCase: { contains: search, mode: 'insensitive' } },
    ];
  }

  return where;
};

export const promptService = {
  async list(query: PromptQuery): Promise<PromptListResponse> {
    const { page, limit } = getPagination(query);
    const skip = (page - 1) * limit;
    const where = buildWhereClause(query);

    const [items, total] = await Promise.all([
      promptRepository.findMany(skip, limit, where),
      promptRepository.count(where),
    ]);

    return { items, page, limit, total };
  },

  async getById(id: string): Promise<PromptResponse> {
    if (!id) throw new BadRequestError('id parameter is required.');

    const item = await promptRepository.findById(id);
    if (!item) throw new NotFoundError('Prompt not found.');

    return item;
  },

  async create(input: CreatePromptInput, actorUserId: string): Promise<PromptResponse> {
    if (!actorUserId) throw new AppError('Unauthorized.', 401);

    validateCreateInput(input);

    const payload: Prisma.PromptCreateInput = {
      title: input.title.trim(),
      content: input.content,
      useCase: input.useCase?.trim() || null,
      model: input.model.trim(),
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

    const created = await promptRepository.create(payload);
    await embeddingService.indexResource('PROMPT', created, actorUserId);
    return created;
  },

  async update(id: string, input: UpdatePromptInput, actorUserId: string): Promise<PromptResponse> {
    if (!id) throw new BadRequestError('id parameter is required.');
    if (!actorUserId) throw new AppError('Unauthorized.', 401);

    const existing = await promptRepository.findById(id);
    if (!existing) throw new NotFoundError('Prompt not found.');
    if (existing.userId !== actorUserId) {
      throw new AppError('Forbidden: you cannot modify this prompt.', 403);
    }

    validateUpdateInput(input);

    const payload: Prisma.PromptUpdateInput = {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.content !== undefined ? { content: input.content } : {}),
      ...(input.useCase !== undefined ? { useCase: input.useCase?.trim() || null } : {}),
      ...(input.model !== undefined ? { model: input.model.trim() } : {}),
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

    const updated = await promptRepository.updateById(id, payload);
    await embeddingService.indexResource('PROMPT', updated, actorUserId);
    return updated;
  },

  async remove(id: string, actorUserId: string): Promise<void> {
    if (!id) throw new BadRequestError('id parameter is required.');
    if (!actorUserId) throw new AppError('Unauthorized.', 401);

    const existing = await promptRepository.findById(id);
    if (!existing) throw new NotFoundError('Prompt not found.');
    if (existing.userId !== actorUserId) {
      throw new AppError('Forbidden: you cannot delete this prompt.', 403);
    }

    await promptRepository.deleteById(id);
    await embeddingService.removeResource('PROMPT', id);
  },
};
