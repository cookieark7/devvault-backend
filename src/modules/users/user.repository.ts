import { Prisma, User } from '@prisma/client';
import { prisma } from '../../config/database';

const userPublicSelect = {
  id: true,
  email: true,
  username: true,
  displayName: true,
  bio: true,
  avatarUrl: true,
  website: true,
  role: true,
  isVerified: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export const userRepository = {
  findMany(skip: number, take: number, search?: string) {
    const where: Prisma.UserWhereInput | undefined = search
      ? {
          OR: [
            { email: { contains: search, mode: 'insensitive' } },
            { username: { contains: search, mode: 'insensitive' } },
            { displayName: { contains: search, mode: 'insensitive' } },
          ],
        }
      : undefined;

    return prisma.user.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      select: userPublicSelect,
    });
  },

  count(search?: string) {
    const where: Prisma.UserWhereInput | undefined = search
      ? {
          OR: [
            { email: { contains: search, mode: 'insensitive' } },
            { username: { contains: search, mode: 'insensitive' } },
            { displayName: { contains: search, mode: 'insensitive' } },
          ],
        }
      : undefined;

    return prisma.user.count({ where });
  },

  findById(id: string) {
    return prisma.user.findUnique({
      where: { id },
      select: userPublicSelect,
    });
  },

  create(data: Prisma.UserCreateInput) {
    return prisma.user.create({
      data,
      select: userPublicSelect,
    });
  },

  updateById(id: string, data: Prisma.UserUpdateInput) {
    return prisma.user.update({
      where: { id },
      data,
      select: userPublicSelect,
    });
  },

  deleteById(id: string): Promise<User> {
    return prisma.user.delete({ where: { id } });
  },
};
