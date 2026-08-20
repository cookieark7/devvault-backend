import { Prisma, Visibility } from '@prisma/client';
import { AppError, BadRequestError, NotFoundError } from '../../common/errors';
import { embeddingService } from '../embeddings/embedding.service';
import { noteRepository } from './note.repository';
import { CreateNoteInput, NoteListResponse, NoteQuery, NoteResponse, UpdateNoteInput } from './note.types';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const parsePagination = (query: NoteQuery): { page: number; limit: number } => {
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

export const noteService = {
  async list(query: NoteQuery): Promise<NoteListResponse> {
    const { page, limit } = parsePagination(query);
    const skip = (page - 1) * limit;

    const where: Prisma.NoteWhereInput = {
      ...(query.userId?.trim() ? { userId: query.userId.trim() } : {}),
      ...(query.visibility ? { visibility: parseVisibility(query.visibility) } : {}),
      ...(query.search?.trim()
        ? {
            OR: [
              { title: { contains: query.search.trim(), mode: 'insensitive' } },
              { content: { contains: query.search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([noteRepository.findMany(skip, limit, where), noteRepository.count(where)]);

    return { items, page, limit, total };
  },

  async getById(id: string): Promise<NoteResponse> {
    if (!id) {
      throw new BadRequestError('id is required.');
    }

    const item = await noteRepository.findById(id);
    if (!item) {
      throw new NotFoundError('Note not found.');
    }

    return item;
  },

  async create(input: CreateNoteInput, actorUserId: string): Promise<NoteResponse> {
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    if (!input.title?.trim()) {
      throw new BadRequestError('title is required.');
    }

    if (!input.content?.trim()) {
      throw new BadRequestError('content is required.');
    }

    const payload: Prisma.NoteCreateInput = {
      title: input.title.trim(),
      content: input.content,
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

    const created = await noteRepository.create(payload);
    await embeddingService.indexResource('NOTE', created, actorUserId);
    return created;
  },

  async update(id: string, input: UpdateNoteInput, actorUserId: string): Promise<NoteResponse> {
    if (!id) {
      throw new BadRequestError('id is required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    if (Object.keys(input).length === 0) {
      throw new BadRequestError('At least one field is required.');
    }

    const existing = await noteRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Note not found.');
    }
    if (existing.userId !== actorUserId) {
      throw new AppError('Forbidden: you cannot modify this note.', 403);
    }

    const payload: Prisma.NoteUpdateInput = {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.content !== undefined ? { content: input.content } : {}),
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

    const updated = await noteRepository.updateById(id, payload);
    await embeddingService.indexResource('NOTE', updated, actorUserId);
    return updated;
  },

  async remove(id: string, actorUserId: string): Promise<void> {
    if (!id) {
      throw new BadRequestError('id is required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    const existing = await noteRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Note not found.');
    }
    if (existing.userId !== actorUserId) {
      throw new AppError('Forbidden: you cannot delete this note.', 403);
    }

    await noteRepository.deleteById(id);
    await embeddingService.removeResource('NOTE', id);
  },
};
