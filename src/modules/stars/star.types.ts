import { ResourceType } from '@prisma/client';

export type StarQuery = {
  page?: number;
  limit?: number;
  userId?: string;
  resourceType?: ResourceType;
};

export type CreateStarInput = {
  resourceType: ResourceType;
  snippetId?: string;
  bookmarkId?: string;
  noteId?: string;
};

export type StarResponse = {
  id: string;
  userId: string;
  resourceType: ResourceType;
  snippetId: string | null;
  bookmarkId: string | null;
  noteId: string | null;
  createdAt: Date;
};

export type StarListResponse = {
  items: StarResponse[];
  page: number;
  limit: number;
  total: number;
};
