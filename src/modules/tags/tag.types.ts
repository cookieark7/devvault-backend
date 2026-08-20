export type TagQuery = {
  page?: number;
  limit?: number;
  userId?: string;
  search?: string;
};

export type CreateTagInput = {
  name: string;
  color?: string;
};

export type UpdateTagInput = Partial<CreateTagInput>;

export type TagResponse = {
  id: string;
  userId: string;
  name: string;
  color: string | null;
};

export type TagListResponse = {
  items: TagResponse[];
  page: number;
  limit: number;
  total: number;
};
