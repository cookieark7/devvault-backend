import { Platform, Visibility } from '@prisma/client';
import { TagSummary } from '../../common/utils/tags';

export type CommandQuery = {
  page?: number;
  limit?: number;
  userId?: string;
  platform?: Platform | string;
  visibility?: Visibility | string;
  search?: string;
};

export type CreateCommandInput = {
  collectionId?: string | null;
  title: string;
  command: string;
  description?: string;
  platform?: Platform | string;
  visibility?: Visibility | string;
  isPinned?: boolean;
  tagIds?: string[];
};

export type UpdateCommandInput = Partial<Omit<CreateCommandInput, 'userId'>>;

export type CommandResponse = {
  id: string;
  title: string;
  command: string;
  description: string | null;
  platform: Platform;
  visibility: Visibility;
  isPinned: boolean;
  userId: string;
  collectionId: string | null;
  tags: TagSummary[];
  createdAt: Date;
  updatedAt: Date;
};

export type CommandListResponse = {
  items: CommandResponse[];
  page: number;
  limit: number;
  total: number;
};
