import { Prisma, Snippet } from '@prisma/client';
import { prisma } from '../../config/database';
import { flattenTags, flattenTagsList, tagRelationSelect } from '../../common/utils/tags';

const snippetPublicSelect = {
  id: true,
  title: true,
  description: true,
  code: true,
  language: true,
  visibility: true,
  isPinned: true,
  viewCount: true,
  copyCount: true,
  userId: true,
  collectionId: true,
  createdAt: true,
  updatedAt: true,
  tags: tagRelationSelect,
} satisfies Prisma.SnippetSelect;

export const snippetRepository = {
  async findMany(skip: number, take: number, where: Prisma.SnippetWhereInput) {
    const rows = await prisma.snippet.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      select: snippetPublicSelect,
    });
    return flattenTagsList(rows);
  },

  count(where: Prisma.SnippetWhereInput) {
    return prisma.snippet.count({ where });
  },

  async findById(id: string) {
    const row = await prisma.snippet.findUnique({
      where: { id },
      select: snippetPublicSelect,
    });
    return row ? flattenTags(row) : null;
  },

  async create(data: Prisma.SnippetCreateInput) {
    const row = await prisma.snippet.create({
      data,
      select: snippetPublicSelect,
    });
    return flattenTags(row);
  },

  async updateById(id: string, data: Prisma.SnippetUpdateInput) {
    const row = await prisma.snippet.update({
      where: { id },
      data,
      select: snippetPublicSelect,
    });
    return flattenTags(row);
  },

  deleteById(id: string): Promise<Snippet> {
    return prisma.snippet.delete({ where: { id } });
  },
};
