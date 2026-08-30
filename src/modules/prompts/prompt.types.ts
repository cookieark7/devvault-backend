import { Visibility } from '@prisma/client';
import { TagSummary } from '../../common/utils/tags';

export type PromptQuery = {
  page?: number;
  limit?: number;
  userId?: string;
  model?: string;
  visibility?: Visibility;
  search?: string;
};

export type CreatePromptInput = {
  collectionId?: string | null;
  title: string;
  content: string;
  useCase?: string;
  model: string;
  visibility?: Visibility;
  isPinned?: boolean;
  tagIds?: string[];
};

export type UpdatePromptInput = Partial<Omit<CreatePromptInput, 'userId'>>;

export type PromptResponse = {
  id: string;
  title: string;
  content: string;
  useCase: string | null;
  model: string;
  visibility: Visibility;
  isPinned: boolean;
  userId: string;
  collectionId: string | null;
  tags: TagSummary[];
  createdAt: Date;
  updatedAt: Date;
};

export type PromptListResponse = {
  items: PromptResponse[];
  page: number;
  limit: number;
  total: number;
};
