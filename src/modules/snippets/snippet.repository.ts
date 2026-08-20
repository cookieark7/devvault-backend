import { Prisma, Snippet } from '@prisma/client';
import { prisma } from '../../config/database';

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
} satisfies Prisma.SnippetSelect;

export const snippetRepository = {
  findMany(skip: number, take: number, where: Prisma.SnippetWhereInput) {
    return prisma.snippet.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      select: snippetPublicSelect,
    });
  },

  count(where: Prisma.SnippetWhereInput) {
    return prisma.snippet.count({ where });
  },

  findById(id: string) {
    return prisma.snippet.findUnique({
      where: { id },
      select: snippetPublicSelect,
    });
  },

  create(data: Prisma.SnippetCreateInput) {
    return prisma.snippet.create({
      data,
      select: snippetPublicSelect,
    });
  },

  updateById(id: string, data: Prisma.SnippetUpdateInput) {
    return prisma.snippet.update({
      where: { id },
      data,
      select: snippetPublicSelect,
    });
  },

  deleteById(id: string): Promise<Snippet> {
    return prisma.snippet.delete({ where: { id } });
  },
};
