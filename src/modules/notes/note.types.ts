import { Visibility } from '@prisma/client';

export type NoteQuery = {
  page?: number;
  limit?: number;
  userId?: string;
  visibility?: Visibility;
  search?: string;
};

export type CreateNoteInput = {
  collectionId?: string | null;
  title: string;
  content: string;
  visibility?: Visibility;
  isPinned?: boolean;
  tags?: string[];
};

export type UpdateNoteInput = Partial<CreateNoteInput>;

export type NoteResponse = {
  id: string;
  userId: string;
  collectionId: string | null;
  title: string;
  content: string;
  visibility: Visibility;
  isPinned: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type NoteListResponse = {
  items: NoteResponse[];
  page: number;
  limit: number;
  total: number;
};
