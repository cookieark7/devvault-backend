import { Bookmark, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { flattenTags, flattenTagsList, tagRelationSelect } from '../../common/utils/tags';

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
  tags: tagRelationSelect,
} satisfies Prisma.BookmarkSelect;

export const bookmarkRepository = {
  async findMany(skip: number, take: number, where: Prisma.BookmarkWhereInput) {
    const rows = await prisma.bookmark.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      select: bookmarkSelect,
    });
    return flattenTagsList(rows);
  },

  count(where: Prisma.BookmarkWhereInput) {
    return prisma.bookmark.count({ where });
  },

  async findById(id: string) {
    const row = await prisma.bookmark.findUnique({ where: { id }, select: bookmarkSelect });
    return row ? flattenTags(row) : null;
  },

  async create(data: Prisma.BookmarkCreateInput) {
    const row = await prisma.bookmark.create({ data, select: bookmarkSelect });
    return flattenTags(row);
  },

  async updateById(id: string, data: Prisma.BookmarkUpdateInput) {
    const row = await prisma.bookmark.update({ where: { id }, data, select: bookmarkSelect });
    return flattenTags(row);
  },

  deleteById(id: string): Promise<Bookmark> {
    return prisma.bookmark.delete({ where: { id } });
  },
};
