import { Prisma } from '@prisma/client';
import { AppError, BadRequestError, NotFoundError } from '../../common/errors';
import { commentRepository } from './comment.repository';
import { CommentListResponse, CommentQuery, CommentResponse, CreateCommentInput, UpdateCommentInput } from './comment.types';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const parsePagination = (query: CommentQuery): { page: number; limit: number } => {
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

export const commentService = {
  async list(query: CommentQuery): Promise<CommentListResponse> {
    const { page, limit } = parsePagination(query);
    const skip = (page - 1) * limit;

    const where: Prisma.CommentWhereInput = {
      ...(query.snippetId?.trim() ? { snippetId: query.snippetId.trim() } : {}),
      ...(query.userId?.trim() ? { userId: query.userId.trim() } : {}),
      ...(query.parentId !== undefined ? { parentId: query.parentId || null } : {}),
    };

    const [items, total] = await Promise.all([
      commentRepository.findMany(skip, limit, where),
      commentRepository.count(where),
    ]);

    return { items, page, limit, total };
  },

  async getById(id: string): Promise<CommentResponse> {
    if (!id) {
      throw new BadRequestError('id is required.');
    }

    const item = await commentRepository.findById(id);
    if (!item) {
      throw new NotFoundError('Comment not found.');
    }

    return item;
  },

  async create(input: CreateCommentInput, actorUserId: string): Promise<CommentResponse> {
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    if (!input.snippetId?.trim()) {
      throw new BadRequestError('snippetId is required.');
    }

    if (!input.content?.trim()) {
      throw new BadRequestError('content is required.');
    }

    const payload: Prisma.CommentCreateInput = {
      content: input.content,
      user: { connect: { id: actorUserId } },
      snippet: { connect: { id: input.snippetId.trim() } },
      ...(input.parentId?.trim() ? { parent: { connect: { id: input.parentId.trim() } } } : {}),
    };

    return commentRepository.create(payload);
  },

  async update(id: string, input: UpdateCommentInput, actorUserId: string): Promise<CommentResponse> {
    if (!id) {
      throw new BadRequestError('id is required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    if (!input.content?.trim()) {
      throw new BadRequestError('content is required.');
    }

    const existing = await commentRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Comment not found.');
    }
    if (existing.userId !== actorUserId) {
      throw new AppError('Forbidden: you cannot modify this comment.', 403);
    }

    return commentRepository.updateById(id, { content: input.content });
  },

  async remove(id: string, actorUserId: string): Promise<void> {
    if (!id) {
      throw new BadRequestError('id is required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    const existing = await commentRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Comment not found.');
    }
    if (existing.userId !== actorUserId) {
      throw new AppError('Forbidden: you cannot delete this comment.', 403);
    }

    await commentRepository.deleteById(id);
  },
};
