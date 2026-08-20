import { Prisma, Tag } from '@prisma/client';
import { prisma } from '../../config/database';

const tagSelect = {
  id: true,
  userId: true,
  name: true,
  color: true,
} satisfies Prisma.TagSelect;

export const tagRepository = {
  findMany(skip: number, take: number, where: Prisma.TagWhereInput) {
    return prisma.tag.findMany({ where, skip, take, orderBy: { name: 'asc' }, select: tagSelect });
  },

  count(where: Prisma.TagWhereInput) {
    return prisma.tag.count({ where });
  },

  findById(id: string) {
    return prisma.tag.findUnique({ where: { id }, select: tagSelect });
  },

  create(data: Prisma.TagCreateInput) {
    return prisma.tag.create({ data, select: tagSelect });
  },

  updateById(id: string, data: Prisma.TagUpdateInput) {
    return prisma.tag.update({ where: { id }, data, select: tagSelect });
  },

  deleteById(id: string): Promise<Tag> {
    return prisma.tag.delete({ where: { id } });
  },

  attachToSnippet(tagId: string, snippetId: string) {
    return prisma.snippetTag.create({
      data: {
        tagId,
        snippetId,
      },
    });
  },

  detachFromSnippet(tagId: string, snippetId: string) {
    return prisma.snippetTag.delete({
      where: {
        snippetId_tagId: {
          snippetId,
          tagId,
        },
      },
    });
  },

  attachToBookmark(tagId: string, bookmarkId: string) {
    return prisma.bookmarkTag.create({
      data: {
        tagId,
        bookmarkId,
      },
    });
  },

  detachFromBookmark(tagId: string, bookmarkId: string) {
    return prisma.bookmarkTag.delete({
      where: {
        bookmarkId_tagId: {
          bookmarkId,
          tagId,
        },
      },
    });
  },

  attachToNote(tagId: string, noteId: string) {
    return prisma.noteTag.create({
      data: {
        tagId,
        noteId,
      },
    });
  },

  detachFromNote(tagId: string, noteId: string) {
    return prisma.noteTag.delete({
      where: {
        noteId_tagId: {
          noteId,
          tagId,
        },
      },
    });
  },

  findSnippetOwner(snippetId: string) {
    return prisma.snippet.findUnique({
      where: { id: snippetId },
      select: { userId: true },
    });
  },

  findBookmarkOwner(bookmarkId: string) {
    return prisma.bookmark.findUnique({
      where: { id: bookmarkId },
      select: { userId: true },
    });
  },

  findNoteOwner(noteId: string) {
    return prisma.note.findUnique({
      where: { id: noteId },
      select: { userId: true },
    });
  },

  attachToCommand(tagId: string, commandId: string) {
    return prisma.commandTag.create({
      data: { tagId, commandId },
    });
  },

  detachFromCommand(tagId: string, commandId: string) {
    return prisma.commandTag.delete({
      where: {
        commandId_tagId: { commandId, tagId },
      },
    });
  },

  attachToPrompt(tagId: string, promptId: string) {
    return prisma.promptTag.create({
      data: { tagId, promptId },
    });
  },

  detachFromPrompt(tagId: string, promptId: string) {
    return prisma.promptTag.delete({
      where: {
        promptId_tagId: { promptId, tagId },
      },
    });
  },

  findCommandOwner(commandId: string) {
    return prisma.command.findUnique({
      where: { id: commandId },
      select: { userId: true },
    });
  },

  findPromptOwner(promptId: string) {
    return prisma.prompt.findUnique({
      where: { id: promptId },
      select: { userId: true },
    });
  },
};
