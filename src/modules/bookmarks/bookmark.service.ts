import { Prisma, Visibility } from '@prisma/client';
import { AppError, BadRequestError, NotFoundError } from '../../common/errors';
import { embeddingService } from '../embeddings/embedding.service';
import { bookmarkRepository } from './bookmark.repository';
import {
  BookmarkListResponse,
  BookmarkQuery,
  BookmarkResponse,
  CreateBookmarkInput,
  UpdateBookmarkInput,
} from './bookmark.types';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const parsePagination = (query: BookmarkQuery): { page: number; limit: number } => {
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

const parseVisibility = (value: Visibility | undefined): Visibility | undefined => {
  if (!value) {
    return undefined;
  }

  if (!Object.values(Visibility).includes(value)) {
    throw new BadRequestError('visibility is invalid.');
  }

  return value;
};

export const bookmarkService = {
  async list(query: BookmarkQuery): Promise<BookmarkListResponse> {
    const { page, limit } = parsePagination(query);
    const skip = (page - 1) * limit;

    const where: Prisma.BookmarkWhereInput = {
      ...(query.userId?.trim() ? { userId: query.userId.trim() } : {}),
      ...(query.visibility ? { visibility: parseVisibility(query.visibility) } : {}),
      ...(query.search?.trim()
        ? {
            OR: [
              { title: { contains: query.search.trim(), mode: 'insensitive' } },
              { description: { contains: query.search.trim(), mode: 'insensitive' } },
              { url: { contains: query.search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      bookmarkRepository.findMany(skip, limit, where),
      bookmarkRepository.count(where),
    ]);

    return { items, page, limit, total };
  },

  async getById(id: string): Promise<BookmarkResponse> {
    if (!id) {
      throw new BadRequestError('id is required.');
    }

    const item = await bookmarkRepository.findById(id);
    if (!item) {
      throw new NotFoundError('Bookmark not found.');
    }

    return item;
  },

  async create(input: CreateBookmarkInput, actorUserId: string): Promise<BookmarkResponse> {
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    if (!input.title?.trim()) {
      throw new BadRequestError('title is required.');
    }

    if (!input.url?.trim()) {
      throw new BadRequestError('url is required.');
    }

    const payload: Prisma.BookmarkCreateInput = {
      title: input.title.trim(),
      url: input.url.trim(),
      description: input.description?.trim() || null,
      favicon: input.favicon?.trim() || null,
      ogImage: input.ogImage?.trim() || null,
      visibility: parseVisibility(input.visibility) ?? Visibility.PRIVATE,
      isPinned: input.isPinned ?? false,
      user: { connect: { id: actorUserId } },
      ...(input.collectionId?.trim() ? { collection: { connect: { id: input.collectionId.trim() } } } : {}),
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

    const created = await bookmarkRepository.create(payload);
    await embeddingService.indexResource('BOOKMARK', created, actorUserId);
    return created;
  },

  async update(id: string, input: UpdateBookmarkInput, actorUserId: string): Promise<BookmarkResponse> {
    if (!id) {
      throw new BadRequestError('id is required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    if (Object.keys(input).length === 0) {
      throw new BadRequestError('At least one field is required.');
    }

    const existing = await bookmarkRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Bookmark not found.');
    }
    if (existing.userId !== actorUserId) {
      throw new AppError('Forbidden: you cannot modify this bookmark.', 403);
    }

    const payload: Prisma.BookmarkUpdateInput = {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.url !== undefined ? { url: input.url.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description?.trim() || null } : {}),
      ...(input.favicon !== undefined ? { favicon: input.favicon?.trim() || null } : {}),
      ...(input.ogImage !== undefined ? { ogImage: input.ogImage?.trim() || null } : {}),
      ...(input.visibility !== undefined ? { visibility: parseVisibility(input.visibility) } : {}),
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

    const updated = await bookmarkRepository.updateById(id, payload);
    await embeddingService.indexResource('BOOKMARK', updated, actorUserId);
    return updated;
  },

  async remove(id: string, actorUserId: string): Promise<void> {
    if (!id) {
      throw new BadRequestError('id is required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    const existing = await bookmarkRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Bookmark not found.');
    }
    if (existing.userId !== actorUserId) {
      throw new AppError('Forbidden: you cannot delete this bookmark.', 403);
    }

    await bookmarkRepository.deleteById(id);
    await embeddingService.removeResource('BOOKMARK', id);
  },
};
