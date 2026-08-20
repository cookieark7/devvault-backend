import { Prisma, Role } from '@prisma/client';
import { BadRequestError, NotFoundError } from '../../common/errors';
import { userRepository } from './user.repository';
import { CreateUserInput, UpdateUserInput, UserListResponse, UserQuery, UserResponse } from './user.types';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const getPagination = (query: UserQuery): { page: number; limit: number } => {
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

const validateCreateInput = (input: CreateUserInput): void => {
  if (!input.email?.trim()) {
    throw new BadRequestError('email is required.');
  }

  if (!input.username?.trim()) {
    throw new BadRequestError('username is required.');
  }

  if (!input.passwordHash?.trim()) {
    throw new BadRequestError('passwordHash is required.');
  }

  if (input.role && !Object.values(Role).includes(input.role)) {
    throw new BadRequestError('role is invalid.');
  }
};

const validateUpdateInput = (input: UpdateUserInput): void => {
  if (Object.keys(input).length === 0) {
    throw new BadRequestError('At least one field is required to update.');
  }

  if (input.role && !Object.values(Role).includes(input.role)) {
    throw new BadRequestError('role is invalid.');
  }
};

export const userService = {
  async list(query: UserQuery): Promise<UserListResponse> {
    const { page, limit } = getPagination(query);
    const search = query.search?.trim() || undefined;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      userRepository.findMany(skip, limit, search),
      userRepository.count(search),
    ]);

    return { items, page, limit, total };
  },

  async getById(id: string): Promise<UserResponse> {
    if (!id) {
      throw new BadRequestError('id parameter is required.');
    }

    const user = await userRepository.findById(id);
    if (!user) {
      throw new NotFoundError('User not found.');
    }

    return user;
  },

  async create(input: CreateUserInput): Promise<UserResponse> {
    validateCreateInput(input);

    const payload: Prisma.UserCreateInput = {
      email: input.email.trim(),
      username: input.username.trim(),
      passwordHash: input.passwordHash,
      displayName: input.displayName?.trim() || null,
      bio: input.bio?.trim() || null,
      avatarUrl: input.avatarUrl?.trim() || null,
      website: input.website?.trim() || null,
      role: input.role ?? Role.USER,
      isVerified: input.isVerified ?? false,
    };

    return userRepository.create(payload);
  },

  async update(id: string, input: UpdateUserInput): Promise<UserResponse> {
    if (!id) {
      throw new BadRequestError('id parameter is required.');
    }

    validateUpdateInput(input);

    const payload: Prisma.UserUpdateInput = {
      ...(input.displayName !== undefined ? { displayName: input.displayName?.trim() || null } : {}),
      ...(input.bio !== undefined ? { bio: input.bio?.trim() || null } : {}),
      ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl?.trim() || null } : {}),
      ...(input.website !== undefined ? { website: input.website?.trim() || null } : {}),
      ...(input.passwordHash !== undefined ? { passwordHash: input.passwordHash } : {}),
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.isVerified !== undefined ? { isVerified: input.isVerified } : {}),
    };

    return userRepository.updateById(id, payload);
  },

  async remove(id: string): Promise<void> {
    if (!id) {
      throw new BadRequestError('id parameter is required.');
    }

    await userRepository.deleteById(id);
  },
};
