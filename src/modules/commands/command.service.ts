import { Platform, Prisma, Visibility } from '@prisma/client';
import { AppError, BadRequestError, NotFoundError } from '../../common/errors';
import { embeddingService } from '../embeddings/embedding.service';
import { commandRepository } from './command.repository';
import {
  CreateCommandInput,
  CommandListResponse,
  CommandQuery,
  CommandResponse,
  UpdateCommandInput,
} from './command.types';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const getPagination = (query: CommandQuery): { page: number; limit: number } => {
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

type NormalizedCommandInput<T> = Omit<T, 'platform' | 'visibility'> & {
  platform?: Platform;
  visibility?: Visibility;
};

const normalizeEnumValue = (value: string): string => value.trim().toUpperCase().replace(/[-\s]+/g, '_');

const parsePlatform = (value: Platform | string | undefined): Platform | undefined => {
  if (!value) return undefined;
  const platform = normalizeEnumValue(value);
  if (!Object.values(Platform).includes(platform as Platform)) {
    throw new BadRequestError('platform is invalid.');
  }
  return platform as Platform;
};

const parseVisibility = (value: Visibility | string | undefined): Visibility | undefined => {
  if (!value) return undefined;
  const visibility = normalizeEnumValue(value);
  if (!Object.values(Visibility).includes(visibility as Visibility)) {
    throw new BadRequestError('visibility is invalid.');
  }
  return visibility as Visibility;
};

const normalizeCreateInput = (input: CreateCommandInput): NormalizedCommandInput<CreateCommandInput> => {
  if (!input.title?.trim()) {
    throw new BadRequestError('title is required.');
  }
  if (!input.command?.trim()) {
    throw new BadRequestError('command is required.');
  }
  return {
    ...input,
    platform: parsePlatform(input.platform),
    visibility: parseVisibility(input.visibility),
  };
};

const normalizeUpdateInput = (input: UpdateCommandInput): NormalizedCommandInput<UpdateCommandInput> => {
  if (Object.keys(input).length === 0) {
    throw new BadRequestError('At least one field is required to update.');
  }
  return {
    ...input,
    platform: parsePlatform(input.platform),
    visibility: parseVisibility(input.visibility),
  };
};

const buildWhereClause = (query: CommandQuery): Prisma.CommandWhereInput => {
  const where: Prisma.CommandWhereInput = {};

  if (query.userId?.trim()) where.userId = query.userId.trim();
  if (query.platform) where.platform = parsePlatform(query.platform);
  if (query.visibility) where.visibility = parseVisibility(query.visibility);

  if (query.search?.trim()) {
    const search = query.search.trim();
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { command: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }

  return where;
};

export const commandService = {
  async list(query: CommandQuery): Promise<CommandListResponse> {
    const { page, limit } = getPagination(query);
    const skip = (page - 1) * limit;
    const where = buildWhereClause(query);

    const [items, total] = await Promise.all([
      commandRepository.findMany(skip, limit, where),
      commandRepository.count(where),
    ]);

    return { items, page, limit, total };
  },

  async getById(id: string): Promise<CommandResponse> {
    if (!id) throw new BadRequestError('id parameter is required.');

    const item = await commandRepository.findById(id);
    if (!item) throw new NotFoundError('Command not found.');

    return item;
  },

  async create(input: CreateCommandInput, actorUserId: string): Promise<CommandResponse> {
    if (!actorUserId) throw new AppError('Unauthorized.', 401);

    const normalizedInput = normalizeCreateInput(input);

    const payload: Prisma.CommandCreateInput = {
      title: normalizedInput.title.trim(),
      command: normalizedInput.command,
      description: normalizedInput.description?.trim() || null,
      platform: normalizedInput.platform ?? Platform.CROSS_PLATFORM,
      visibility: normalizedInput.visibility ?? Visibility.PRIVATE,
      isPinned: normalizedInput.isPinned ?? false,
      user: { connect: { id: actorUserId } },
      ...(normalizedInput.collectionId?.trim()
        ? { collection: { connect: { id: normalizedInput.collectionId.trim() } } }
        : {}),
      ...(normalizedInput.tags && normalizedInput.tags.length > 0
        ? {
            tags: {
              create: normalizedInput.tags.map((tagStr) => ({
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

    const created = await commandRepository.create(payload);
    await embeddingService.indexResource('COMMAND', created, actorUserId);
    return created;
  },

  async update(id: string, input: UpdateCommandInput, actorUserId: string): Promise<CommandResponse> {
    if (!id) throw new BadRequestError('id parameter is required.');
    if (!actorUserId) throw new AppError('Unauthorized.', 401);

    const existing = await commandRepository.findById(id);
    if (!existing) throw new NotFoundError('Command not found.');
    if (existing.userId !== actorUserId) {
      throw new AppError('Forbidden: you cannot modify this command.', 403);
    }

    const normalizedInput = normalizeUpdateInput(input);

    const payload: Prisma.CommandUpdateInput = {
      ...(normalizedInput.title !== undefined ? { title: normalizedInput.title.trim() } : {}),
      ...(normalizedInput.command !== undefined ? { command: normalizedInput.command } : {}),
      ...(normalizedInput.description !== undefined ? { description: normalizedInput.description?.trim() || null } : {}),
      ...(normalizedInput.platform !== undefined ? { platform: normalizedInput.platform } : {}),
      ...(normalizedInput.visibility !== undefined ? { visibility: normalizedInput.visibility } : {}),
      ...(normalizedInput.isPinned !== undefined ? { isPinned: normalizedInput.isPinned } : {}),
      ...(normalizedInput.collectionId !== undefined
        ? normalizedInput.collectionId
          ? { collection: { connect: { id: normalizedInput.collectionId.trim() } } }
          : { collection: { disconnect: true } }
        : {}),
      ...(normalizedInput.tags !== undefined
        ? {
            tags: {
              deleteMany: {},
              create: normalizedInput.tags.map((tagStr) => ({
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

    const updated = await commandRepository.updateById(id, payload);
    await embeddingService.indexResource('COMMAND', updated, actorUserId);
    return updated;
  },

  async remove(id: string, actorUserId: string): Promise<void> {
    if (!id) throw new BadRequestError('id parameter is required.');
    if (!actorUserId) throw new AppError('Unauthorized.', 401);

    const existing = await commandRepository.findById(id);
    if (!existing) throw new NotFoundError('Command not found.');
    if (existing.userId !== actorUserId) {
      throw new AppError('Forbidden: you cannot delete this command.', 403);
    }

    await commandRepository.deleteById(id);
    await embeddingService.removeResource('COMMAND', id);
  },
};
