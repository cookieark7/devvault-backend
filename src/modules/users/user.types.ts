import { Role } from '@prisma/client';

export type UserQuery = {
  page?: number;
  limit?: number;
  search?: string;
};

export type CreateUserInput = {
  email: string;
  username: string;
  passwordHash: string;
  displayName?: string;
  bio?: string;
  avatarUrl?: string;
  website?: string;
  role?: Role;
  isVerified?: boolean;
};

export type UpdateUserInput = Partial<Omit<CreateUserInput, 'email' | 'username' | 'passwordHash'>> & {
  passwordHash?: string;
};

export type UserListResponse = {
  items: UserResponse[];
  page: number;
  limit: number;
  total: number;
};

export type UserResponse = {
  id: string;
  email: string;
  username: string;
  displayName: string | null;
  bio: string | null;
  avatarUrl: string | null;
  website: string | null;
  role: Role;
  isVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
};
