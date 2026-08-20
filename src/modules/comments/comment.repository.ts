import { Comment, Prisma } from '@prisma/client';
import { prisma } from '../../config/database';

const commentSelect = {
  id: true,
  userId: true,
  snippetId: true,
  content: true,
  parentId: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.CommentSelect;

export const commentRepository = {
  findMany(skip: number, take: number, where: Prisma.CommentWhereInput) {
    return prisma.comment.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      select: commentSelect,
    });
  },

  count(where: Prisma.CommentWhereInput) {
    return prisma.comment.count({ where });
  },

  findById(id: string) {
    return prisma.comment.findUnique({ where: { id }, select: commentSelect });
  },

  create(data: Prisma.CommentCreateInput) {
    return prisma.comment.create({ data, select: commentSelect });
  },

  updateById(id: string, data: Prisma.CommentUpdateInput) {
    return prisma.comment.update({ where: { id }, data, select: commentSelect });
  },

  deleteById(id: string): Promise<Comment> {
    return prisma.comment.delete({ where: { id } });
  },
};
