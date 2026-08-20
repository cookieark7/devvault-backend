import { Bookmark, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';

const bookmarkSelect = {
  id: true,
  userId: true,
  collectionId: true,
  title: true,
  url: true,
  description: true,
  favicon: true,
  ogImage: true,
  visibility: true,
  isPinned: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.BookmarkSelect;

export const bookmarkRepository = {
  findMany(skip: number, take: number, where: Prisma.BookmarkWhereInput) {
    return prisma.bookmark.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      select: bookmarkSelect,
    });
  },

  count(where: Prisma.BookmarkWhereInput) {
    return prisma.bookmark.count({ where });
  },

  findById(id: string) {
    return prisma.bookmark.findUnique({ where: { id }, select: bookmarkSelect });
  },

  create(data: Prisma.BookmarkCreateInput) {
    return prisma.bookmark.create({ data, select: bookmarkSelect });
  },

  updateById(id: string, data: Prisma.BookmarkUpdateInput) {
    return prisma.bookmark.update({ where: { id }, data, select: bookmarkSelect });
  },

  deleteById(id: string): Promise<Bookmark> {
    return prisma.bookmark.delete({ where: { id } });
  },
};
