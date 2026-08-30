import { Note, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { flattenTags, flattenTagsList, tagRelationSelect } from '../../common/utils/tags';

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
  tags: tagRelationSelect,
} satisfies Prisma.NoteSelect;

export const noteRepository = {
  async findMany(skip: number, take: number, where: Prisma.NoteWhereInput) {
    const rows = await prisma.note.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      select: noteSelect,
    });
    return flattenTagsList(rows);
  },

  count(where: Prisma.NoteWhereInput) {
    return prisma.note.count({ where });
  },

  async findById(id: string) {
    const row = await prisma.note.findUnique({ where: { id }, select: noteSelect });
    return row ? flattenTags(row) : null;
  },

  async create(data: Prisma.NoteCreateInput) {
    const row = await prisma.note.create({ data, select: noteSelect });
    return flattenTags(row);
  },

  async updateById(id: string, data: Prisma.NoteUpdateInput) {
    const row = await prisma.note.update({ where: { id }, data, select: noteSelect });
    return flattenTags(row);
  },

  deleteById(id: string): Promise<Note> {
    return prisma.note.delete({ where: { id } });
  },
};
