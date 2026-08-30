import { Visibility } from '@prisma/client';
import { TagSummary } from '../../common/utils/tags';

export type BookmarkQuery = {
  page?: number;
  limit?: number;
  userId?: string;
  visibility?: Visibility;
  search?: string;
};

export type CreateBookmarkInput = {
  collectionId?: string | null;
  title: string;
  url: string;
  description?: string;
  favicon?: string;
  ogImage?: string;
  visibility?: Visibility;
  isPinned?: boolean;
  tagIds?: string[];
};

export type UpdateBookmarkInput = Partial<CreateBookmarkInput>;

export type BookmarkResponse = {
  id: string;
  userId: string;
  collectionId: string | null;
  title: string;
  url: string;
  description: string | null;
  favicon: string | null;
  ogImage: string | null;
  visibility: Visibility;
  isPinned: boolean;
  tags: TagSummary[];
  createdAt: Date;
  updatedAt: Date;
};

export type BookmarkListResponse = {
  items: BookmarkResponse[];
  page: number;
  limit: number;
  total: number;
};
