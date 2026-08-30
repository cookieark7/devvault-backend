import { Prisma, Command } from '@prisma/client';
import { prisma } from '../../config/database';
import { flattenTags, flattenTagsList, tagRelationSelect } from '../../common/utils/tags';

const commandPublicSelect = {
  id: true,
  title: true,
  command: true,
  description: true,
  platform: true,
  visibility: true,
  isPinned: true,
  userId: true,
  collectionId: true,
  createdAt: true,
  updatedAt: true,
  tags: tagRelationSelect,
} satisfies Prisma.CommandSelect;

export const commandRepository = {
  async findMany(skip: number, take: number, where: Prisma.CommandWhereInput) {
    const rows = await prisma.command.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      select: commandPublicSelect,
    });
    return flattenTagsList(rows);
  },

  count(where: Prisma.CommandWhereInput) {
    return prisma.command.count({ where });
  },

  async findById(id: string) {
    const row = await prisma.command.findUnique({
      where: { id },
      select: commandPublicSelect,
    });
    return row ? flattenTags(row) : null;
  },

  async create(data: Prisma.CommandCreateInput) {
    const row = await prisma.command.create({
      data,
      select: commandPublicSelect,
    });
    return flattenTags(row);
  },

  async updateById(id: string, data: Prisma.CommandUpdateInput) {
    const row = await prisma.command.update({
      where: { id },
      data,
      select: commandPublicSelect,
    });
    return flattenTags(row);
  },

  deleteById(id: string): Promise<Command> {
    return prisma.command.delete({ where: { id } });
  },
};
