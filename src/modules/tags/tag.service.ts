import { Prisma } from '@prisma/client';
import { AppError, BadRequestError, NotFoundError } from '../../common/errors';
import { tagRepository } from './tag.repository';
import { CreateTagInput, TagListResponse, TagQuery, TagResponse, UpdateTagInput } from './tag.types';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const parsePagination = (query: TagQuery): { page: number; limit: number } => {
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

export const tagService = {
  async list(query: TagQuery): Promise<TagListResponse> {
    const { page, limit } = parsePagination(query);
    const skip = (page - 1) * limit;

    const where: Prisma.TagWhereInput = {
      ...(query.userId?.trim() ? { userId: query.userId.trim() } : {}),
      ...(query.search?.trim()
        ? { name: { contains: query.search.trim(), mode: 'insensitive' } }
        : {}),
    };

    const [items, total] = await Promise.all([tagRepository.findMany(skip, limit, where), tagRepository.count(where)]);

    return { items, page, limit, total };
  },

  async getById(id: string): Promise<TagResponse> {
    if (!id) {
      throw new BadRequestError('id is required.');
    }

    const item = await tagRepository.findById(id);
    if (!item) {
      throw new NotFoundError('Tag not found.');
    }

    return item;
  },

  async create(input: CreateTagInput, actorUserId: string): Promise<TagResponse> {
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    if (!input.name?.trim()) {
      throw new BadRequestError('name is required.');
    }

    const payload: Prisma.TagCreateInput = {
      name: input.name.trim(),
      color: input.color?.trim() || null,
      user: { connect: { id: actorUserId } },
    };

    return tagRepository.create(payload);
  },

  async update(id: string, input: UpdateTagInput, actorUserId: string): Promise<TagResponse> {
    if (!id) {
      throw new BadRequestError('id is required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    if (Object.keys(input).length === 0) {
      throw new BadRequestError('At least one field is required.');
    }

    const existing = await tagRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Tag not found.');
    }
    if (existing.userId !== actorUserId) {
      throw new AppError('Forbidden: you cannot modify this tag.', 403);
    }

    const payload: Prisma.TagUpdateInput = {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.color !== undefined ? { color: input.color?.trim() || null } : {}),
    };

    return tagRepository.updateById(id, payload);
  },

  async remove(id: string, actorUserId: string): Promise<void> {
    if (!id) {
      throw new BadRequestError('id is required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    const existing = await tagRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Tag not found.');
    }
    if (existing.userId !== actorUserId) {
      throw new AppError('Forbidden: you cannot delete this tag.', 403);
    }

    await tagRepository.deleteById(id);
  },

  async attachTagToSnippet(tagId: string, snippetId: string, actorUserId: string): Promise<void> {
    if (!tagId || !snippetId) {
      throw new BadRequestError('tagId and snippetId are required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    const [tag, snippet] = await Promise.all([tagRepository.findById(tagId), tagRepository.findSnippetOwner(snippetId)]);
    if (!tag) {
      throw new NotFoundError('Tag not found.');
    }
    if (!snippet) {
      throw new NotFoundError('Snippet not found.');
    }
    if (tag.userId !== actorUserId || snippet.userId !== actorUserId) {
      throw new AppError('Forbidden: ownership required for tag and snippet.', 403);
    }

    await tagRepository.attachToSnippet(tagId, snippetId);
  },

  async detachTagFromSnippet(tagId: string, snippetId: string, actorUserId: string): Promise<void> {
    if (!tagId || !snippetId) {
      throw new BadRequestError('tagId and snippetId are required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    const [tag, snippet] = await Promise.all([tagRepository.findById(tagId), tagRepository.findSnippetOwner(snippetId)]);
    if (!tag) {
      throw new NotFoundError('Tag not found.');
    }
    if (!snippet) {
      throw new NotFoundError('Snippet not found.');
    }
    if (tag.userId !== actorUserId || snippet.userId !== actorUserId) {
      throw new AppError('Forbidden: ownership required for tag and snippet.', 403);
    }

    await tagRepository.detachFromSnippet(tagId, snippetId);
  },

  async attachTagToBookmark(tagId: string, bookmarkId: string, actorUserId: string): Promise<void> {
    if (!tagId || !bookmarkId) {
      throw new BadRequestError('tagId and bookmarkId are required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    const [tag, bookmark] = await Promise.all([tagRepository.findById(tagId), tagRepository.findBookmarkOwner(bookmarkId)]);
    if (!tag) {
      throw new NotFoundError('Tag not found.');
    }
    if (!bookmark) {
      throw new NotFoundError('Bookmark not found.');
    }
    if (tag.userId !== actorUserId || bookmark.userId !== actorUserId) {
      throw new AppError('Forbidden: ownership required for tag and bookmark.', 403);
    }

    await tagRepository.attachToBookmark(tagId, bookmarkId);
  },

  async detachTagFromBookmark(tagId: string, bookmarkId: string, actorUserId: string): Promise<void> {
    if (!tagId || !bookmarkId) {
      throw new BadRequestError('tagId and bookmarkId are required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    const [tag, bookmark] = await Promise.all([tagRepository.findById(tagId), tagRepository.findBookmarkOwner(bookmarkId)]);
    if (!tag) {
      throw new NotFoundError('Tag not found.');
    }
    if (!bookmark) {
      throw new NotFoundError('Bookmark not found.');
    }
    if (tag.userId !== actorUserId || bookmark.userId !== actorUserId) {
      throw new AppError('Forbidden: ownership required for tag and bookmark.', 403);
    }

    await tagRepository.detachFromBookmark(tagId, bookmarkId);
  },

  async attachTagToNote(tagId: string, noteId: string, actorUserId: string): Promise<void> {
    if (!tagId || !noteId) {
      throw new BadRequestError('tagId and noteId are required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    const [tag, note] = await Promise.all([tagRepository.findById(tagId), tagRepository.findNoteOwner(noteId)]);
    if (!tag) {
      throw new NotFoundError('Tag not found.');
    }
    if (!note) {
      throw new NotFoundError('Note not found.');
    }
    if (tag.userId !== actorUserId || note.userId !== actorUserId) {
      throw new AppError('Forbidden: ownership required for tag and note.', 403);
    }

    await tagRepository.attachToNote(tagId, noteId);
  },

  async detachTagFromNote(tagId: string, noteId: string, actorUserId: string): Promise<void> {
    if (!tagId || !noteId) {
      throw new BadRequestError('tagId and noteId are required.');
    }
    if (!actorUserId) {
      throw new AppError('Unauthorized.', 401);
    }

    const [tag, note] = await Promise.all([tagRepository.findById(tagId), tagRepository.findNoteOwner(noteId)]);
    if (!tag) {
      throw new NotFoundError('Tag not found.');
    }
    if (!note) {
      throw new NotFoundError('Note not found.');
    }
    if (tag.userId !== actorUserId || note.userId !== actorUserId) {
      throw new AppError('Forbidden: ownership required for tag and note.', 403);
    }

    await tagRepository.detachFromNote(tagId, noteId);
  },

  async attachTagToCommand(tagId: string, commandId: string, actorUserId: string): Promise<void> {
    if (!tagId || !commandId) throw new BadRequestError('tagId and commandId are required.');
    if (!actorUserId) throw new AppError('Unauthorized.', 401);

    const [tag, command] = await Promise.all([tagRepository.findById(tagId), tagRepository.findCommandOwner(commandId)]);
    if (!tag) throw new NotFoundError('Tag not found.');
    if (!command) throw new NotFoundError('Command not found.');
    if (tag.userId !== actorUserId || command.userId !== actorUserId) {
      throw new AppError('Forbidden: ownership required for tag and command.', 403);
    }

    await tagRepository.attachToCommand(tagId, commandId);
  },

  async detachTagFromCommand(tagId: string, commandId: string, actorUserId: string): Promise<void> {
    if (!tagId || !commandId) throw new BadRequestError('tagId and commandId are required.');
    if (!actorUserId) throw new AppError('Unauthorized.', 401);

    const [tag, command] = await Promise.all([tagRepository.findById(tagId), tagRepository.findCommandOwner(commandId)]);
    if (!tag) throw new NotFoundError('Tag not found.');
    if (!command) throw new NotFoundError('Command not found.');
    if (tag.userId !== actorUserId || command.userId !== actorUserId) {
      throw new AppError('Forbidden: ownership required for tag and command.', 403);
    }

    await tagRepository.detachFromCommand(tagId, commandId);
  },

  async attachTagToPrompt(tagId: string, promptId: string, actorUserId: string): Promise<void> {
    if (!tagId || !promptId) throw new BadRequestError('tagId and promptId are required.');
    if (!actorUserId) throw new AppError('Unauthorized.', 401);

    const [tag, prompt] = await Promise.all([tagRepository.findById(tagId), tagRepository.findPromptOwner(promptId)]);
    if (!tag) throw new NotFoundError('Tag not found.');
    if (!prompt) throw new NotFoundError('Prompt not found.');
    if (tag.userId !== actorUserId || prompt.userId !== actorUserId) {
      throw new AppError('Forbidden: ownership required for tag and prompt.', 403);
    }

    await tagRepository.attachToPrompt(tagId, promptId);
  },

  async detachTagFromPrompt(tagId: string, promptId: string, actorUserId: string): Promise<void> {
    if (!tagId || !promptId) throw new BadRequestError('tagId and promptId are required.');
    if (!actorUserId) throw new AppError('Unauthorized.', 401);

    const [tag, prompt] = await Promise.all([tagRepository.findById(tagId), tagRepository.findPromptOwner(promptId)]);
    if (!tag) throw new NotFoundError('Tag not found.');
    if (!prompt) throw new NotFoundError('Prompt not found.');
    if (tag.userId !== actorUserId || prompt.userId !== actorUserId) {
      throw new AppError('Forbidden: ownership required for tag and prompt.', 403);
    }

    await tagRepository.detachFromPrompt(tagId, promptId);
  },
};
