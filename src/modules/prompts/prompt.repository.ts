import { Prisma, Prompt } from '@prisma/client';
import { prisma } from '../../config/database';
import { flattenTags, flattenTagsList, tagRelationSelect } from '../../common/utils/tags';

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
  tags: tagRelationSelect,
} satisfies Prisma.PromptSelect;

export const promptRepository = {
  async findMany(skip: number, take: number, where: Prisma.PromptWhereInput) {
    const rows = await prisma.prompt.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      select: promptPublicSelect,
    });
    return flattenTagsList(rows);
  },

  count(where: Prisma.PromptWhereInput) {
    return prisma.prompt.count({ where });
  },

  async findById(id: string) {
    const row = await prisma.prompt.findUnique({
      where: { id },
      select: promptPublicSelect,
    });
    return row ? flattenTags(row) : null;
  },

  async create(data: Prisma.PromptCreateInput) {
    const row = await prisma.prompt.create({
      data,
      select: promptPublicSelect,
    });
    return flattenTags(row);
  },

  async updateById(id: string, data: Prisma.PromptUpdateInput) {
    const row = await prisma.prompt.update({
      where: { id },
      data,
      select: promptPublicSelect,
    });
    return flattenTags(row);
  },

  deleteById(id: string): Promise<Prompt> {
    return prisma.prompt.delete({ where: { id } });
  },
};
