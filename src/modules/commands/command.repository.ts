import { Prisma, Command } from '@prisma/client';
import { prisma } from '../../config/database';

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
} satisfies Prisma.CommandSelect;

export const commandRepository = {
  findMany(skip: number, take: number, where: Prisma.CommandWhereInput) {
    return prisma.command.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      select: commandPublicSelect,
    });
  },

  count(where: Prisma.CommandWhereInput) {
    return prisma.command.count({ where });
  },

  findById(id: string) {
    return prisma.command.findUnique({
      where: { id },
      select: commandPublicSelect,
    });
  },

  create(data: Prisma.CommandCreateInput) {
    return prisma.command.create({
      data,
      select: commandPublicSelect,
    });
  },

  updateById(id: string, data: Prisma.CommandUpdateInput) {
    return prisma.command.update({
      where: { id },
      data,
      select: commandPublicSelect,
    });
  },

  deleteById(id: string): Promise<Command> {
    return prisma.command.delete({ where: { id } });
  },
};
