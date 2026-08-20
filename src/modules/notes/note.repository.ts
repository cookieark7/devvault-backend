import { Note, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';

const noteSelect = {
  id: true,
  userId: true,
  collectionId: true,
  title: true,
  content: true,
  visibility: true,
  isPinned: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.NoteSelect;

export const noteRepository = {
  findMany(skip: number, take: number, where: Prisma.NoteWhereInput) {
    return prisma.note.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      select: noteSelect,
    });
  },

  count(where: Prisma.NoteWhereInput) {
    return prisma.note.count({ where });
  },

  findById(id: string) {
    return prisma.note.findUnique({ where: { id }, select: noteSelect });
  },

  create(data: Prisma.NoteCreateInput) {
    return prisma.note.create({ data, select: noteSelect });
  },

  updateById(id: string, data: Prisma.NoteUpdateInput) {
    return prisma.note.update({ where: { id }, data, select: noteSelect });
  },

  deleteById(id: string): Promise<Note> {
    return prisma.note.delete({ where: { id } });
  },
};
