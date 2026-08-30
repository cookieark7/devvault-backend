import { Visibility } from '@prisma/client';
import { TagSummary } from '../../common/utils/tags';

export type SnippetQuery = {
  page?: number;
  limit?: number;
  userId?: string;
  language?: string;
  visibility?: Visibility;
  search?: string;
};

export type CreateSnippetInput = {
  collectionId?: string | null;
  title: string;
  description?: string;
  code: string;
  language: string;
  visibility?: Visibility;
  isPinned?: boolean;
  tagIds?: string[];
};

export type UpdateSnippetInput = Partial<Omit<CreateSnippetInput, 'userId'>>;

export type SnippetResponse = {
  id: string;
  title: string;
  description: string | null;
  code: string;
  language: string;
  visibility: Visibility;
  isPinned: boolean;
  viewCount: number;
  copyCount: number;
  userId: string;
  collectionId: string | null;
  tags: TagSummary[];
  createdAt: Date;
  updatedAt: Date;
};

export type SnippetListResponse = {
  items: SnippetResponse[];
  page: number;
  limit: number;
  total: number;
};
