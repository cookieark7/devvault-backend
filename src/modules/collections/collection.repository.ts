import { Collection, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';

const collectionSelect = {
  id: true,
  userId: true,
  name: true,
  description: true,
  color: true,
  icon: true,
  isPinned: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.CollectionSelect;

export const collectionRepository = {
  findMany(skip: number, take: number, where: Prisma.CollectionWhereInput) {
    return prisma.collection.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      select: collectionSelect,
    });
  },

  count(where: Prisma.CollectionWhereInput) {
    return prisma.collection.count({ where });
  },

  findById(id: string) {
    return prisma.collection.findUnique({
      where: { id },
      select: collectionSelect,
    });
  },

  create(data: Prisma.CollectionCreateInput) {
    return prisma.collection.create({ data, select: collectionSelect });
  },

  updateById(id: string, data: Prisma.CollectionUpdateInput) {
    return prisma.collection.update({ where: { id }, data, select: collectionSelect });
  },

  deleteById(id: string): Promise<Collection> {
    return prisma.collection.delete({ where: { id } });
  },
};
