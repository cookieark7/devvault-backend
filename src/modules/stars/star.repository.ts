import { Prisma, Star } from '@prisma/client';
import { prisma } from '../../config/database';

const starSelect = {
  id: true,
  userId: true,
  resourceType: true,
  snippetId: true,
  bookmarkId: true,
  noteId: true,
  createdAt: true,
} satisfies Prisma.StarSelect;

export const starRepository = {
  findMany(skip: number, take: number, where: Prisma.StarWhereInput) {
    return prisma.star.findMany({ where, skip, take, orderBy: { createdAt: 'desc' }, select: starSelect });
  },

  count(where: Prisma.StarWhereInput) {
    return prisma.star.count({ where });
  },

  findById(id: string) {
    return prisma.star.findUnique({ where: { id }, select: starSelect });
  },

  create(data: Prisma.StarCreateInput) {
    return prisma.star.create({ data, select: starSelect });
  },

  deleteById(id: string): Promise<Star> {
    return prisma.star.delete({ where: { id } });
  },
};
