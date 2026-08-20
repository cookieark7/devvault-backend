export type CollectionQuery = {
  page?: number;
  limit?: number;
  userId?: string;
  search?: string;
};

export type CreateCollectionInput = {
  name: string;
  description?: string;
  color?: string;
  icon?: string;
  isPinned?: boolean;
};

export type UpdateCollectionInput = Partial<CreateCollectionInput>;

export type CollectionResponse = {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  color: string | null;
  icon: string | null;
  isPinned: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type CollectionListResponse = {
  items: CollectionResponse[];
  page: number;
  limit: number;
  total: number;
};
