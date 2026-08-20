import { Prisma, ResourceType } from '@prisma/client';
import { AppError, BadRequestError, NotFoundError } from '../../common/errors';
import { starRepository } from './star.repository';
import { CreateStarInput, StarListResponse, StarQuery, StarResponse } from './star.types';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const parsePagination = (query: StarQuery): { page: number; limit: number } => {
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

const parseResourceType = (value: ResourceType | undefined): ResourceType | undefined => {
  if (!value) {
    return undefined;
  }

  if (!Object.values(ResourceType).includes(value)) {
    throw new BadRequestError('resourceType is invalid.');
  }

  return value;
};

const validateResourceReference = (input: CreateStarInput): void => {
  if (!parseResourceType(input.resourceType)) {
    throw new BadRequestError('resourceType is required.');
  }

  const provided = [input.snippetId, input.bookmarkId, input.noteId].filter(Boolean);
  if (provided.length !== 1) {
    throw new BadRequestError('Exactly one of snippetId, bookmarkId, or noteId is required.');
  }

  if (input.resourceType === ResourceType.SNIPPET && !input.snippetId) {
    throw new BadRequestError('snippetId is required for resourceType SNIPPET.');
  }

  if (input.resourceType === ResourceType.BOOKMARK && !input.bookmarkId) {
    throw new BadRequestError('bookmarkId is required for resourceType BOOKMARK.');
  }

  if (input.resourceType === ResourceType.NOTE && !input.noteId) {
    throw new BadRequestError('noteId is required for resourceType NOTE.');
  }
};

export const starService = {
  async list(query: StarQuery): Promise<StarListResponse> {
    const { page, limit } = parsePagination(query);
    const skip = (page - 1) * limit;

    const where: Prisma.StarWhereInput = {
      ...(query.userId?.trim() ? { userId: query.userId.trim() } : {}),
      ...(query.resourceType ? { resourceType: parseResourceType(query.resourceType) } : {}),
    };

    const [items, total] = await Promise.all([starRepository.findMany(skip, limit, where), starRepository.count(where)]);

    return { items, page, limit, total };
  },

  async getById(id: string): Promise<StarResponse> {
    if (!id) {
      throw new BadRequestError('id is required.');
    }

    const item = await starRepository.findById(id);
    if (!item) {
      throw new NotFoundError('Star not found.');
    }

    return item;
  },

  async create(input: CreateStarInput, actorUserId: string): Promise<StarResponse> {
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    validateResourceReference(input);

    const payload: Prisma.StarCreateInput = {
      resourceType: input.resourceType,
      user: { connect: { id: actorUserId } },
      ...(input.snippetId ? { snippet: { connect: { id: input.snippetId.trim() } } } : {}),
      ...(input.bookmarkId ? { bookmark: { connect: { id: input.bookmarkId.trim() } } } : {}),
      ...(input.noteId ? { note: { connect: { id: input.noteId.trim() } } } : {}),
    };

    return starRepository.create(payload);
  },

  async remove(id: string, actorUserId: string): Promise<void> {
    if (!id) {
      throw new BadRequestError('id is required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    const existing = await starRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Star not found.');
    }
    if (existing.userId !== actorUserId) {
      throw new AppError('Forbidden: you cannot delete this star.', 403);
    }

    await starRepository.deleteById(id);
  },
};
