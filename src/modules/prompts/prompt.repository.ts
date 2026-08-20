import { Prisma, Prompt } from '@prisma/client';
import { prisma } from '../../config/database';

const promptPublicSelect = {
  id: true,
  title: true,
  content: true,
  useCase: true,
  model: true,
  visibility: true,
  isPinned: true,
  userId: true,
  collectionId: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.PromptSelect;

export const promptRepository = {
  findMany(skip: number, take: number, where: Prisma.PromptWhereInput) {
    return prisma.prompt.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      select: promptPublicSelect,
    });
  },

  count(where: Prisma.PromptWhereInput) {
    return prisma.prompt.count({ where });
  },

  findById(id: string) {
    return prisma.prompt.findUnique({
      where: { id },
      select: promptPublicSelect,
    });
  },

  create(data: Prisma.PromptCreateInput) {
    return prisma.prompt.create({
      data,
      select: promptPublicSelect,
    });
  },

  updateById(id: string, data: Prisma.PromptUpdateInput) {
    return prisma.prompt.update({
      where: { id },
      data,
      select: promptPublicSelect,
    });
  },

  deleteById(id: string): Promise<Prompt> {
    return prisma.prompt.delete({ where: { id } });
  },
};
