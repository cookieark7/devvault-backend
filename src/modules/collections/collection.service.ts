import { Prisma } from '@prisma/client';
import { AppError, BadRequestError, NotFoundError } from '../../common/errors';
import { collectionRepository } from './collection.repository';
import {
  CollectionListResponse,
  CollectionQuery,
  CollectionResponse,
  CreateCollectionInput,
  UpdateCollectionInput,
} from './collection.types';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const parsePagination = (query: CollectionQuery): { page: number; limit: number } => {
  const page = query.page ?? DEFAULT_PAGE;
  const limit = query.limit ?? DEFAULT_LIMIT;

  if (!Number.isInteger(page) || page < 1) {
    throw new BadRequestError('page must be a positive integer.');
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    throw new BadRequestError(`limit must be between 1 and ${MAX_LIMIT}.`);
  }

  return { page, limit };
};

export const collectionService = {
  async list(query: CollectionQuery): Promise<CollectionListResponse> {
    const { page, limit } = parsePagination(query);
    const skip = (page - 1) * limit;

    const where: Prisma.CollectionWhereInput = {
      ...(query.userId?.trim() ? { userId: query.userId.trim() } : {}),
      ...(query.search?.trim()
        ? {
            name: {
              contains: query.search.trim(),
              mode: 'insensitive',
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      collectionRepository.findMany(skip, limit, where),
      collectionRepository.count(where),
    ]);

    return { items, page, limit, total };
  },

  async getById(id: string): Promise<CollectionResponse> {
    if (!id) {
      throw new BadRequestError('id is required.');
    }

    const item = await collectionRepository.findById(id);
    if (!item) {
      throw new NotFoundError('Collection not found.');
    }

    return item;
  },

  async create(input: CreateCollectionInput, actorUserId: string): Promise<CollectionResponse> {
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    if (!input.name?.trim()) {
      throw new BadRequestError('name is required.');
    }

    const payload: Prisma.CollectionCreateInput = {
      name: input.name.trim(),
      description: input.description?.trim() || null,
      color: input.color?.trim() || null,
      icon: input.icon?.trim() || null,
      isPinned: input.isPinned ?? false,
      user: { connect: { id: actorUserId } },
    };

    return collectionRepository.create(payload);
  },

  async update(id: string, input: UpdateCollectionInput, actorUserId: string): Promise<CollectionResponse> {
    if (!id) {
      throw new BadRequestError('id is required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    if (Object.keys(input).length === 0) {
      throw new BadRequestError('At least one field is required.');
    }

    const existing = await collectionRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Collection not found.');
    }
    if (existing.userId !== actorUserId) {
      throw new AppError('Forbidden: you cannot modify this collection.', 403);
    }

    const payload: Prisma.CollectionUpdateInput = {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description?.trim() || null } : {}),
      ...(input.color !== undefined ? { color: input.color?.trim() || null } : {}),
      ...(input.icon !== undefined ? { icon: input.icon?.trim() || null } : {}),
      ...(input.isPinned !== undefined ? { isPinned: input.isPinned } : {}),
    };

    return collectionRepository.updateById(id, payload);
  },

  async remove(id: string, actorUserId: string): Promise<void> {
    if (!id) {
      throw new BadRequestError('id is required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    const existing = await collectionRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Collection not found.');
    }
    if (existing.userId !== actorUserId) {
      throw new AppError('Forbidden: you cannot delete this collection.', 403);
    }

    await collectionRepository.deleteById(id);
  },
};
