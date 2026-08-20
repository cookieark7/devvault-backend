export type CommentQuery = {
  page?: number;
  limit?: number;
  snippetId?: string;
  userId?: string;
  parentId?: string;
};

export type CreateCommentInput = {
  snippetId: string;
  content: string;
  parentId?: string | null;
};

export type UpdateCommentInput = {
  content: string;
};

export type CommentResponse = {
  id: string;
  userId: string;
  snippetId: string;
  content: string;
  parentId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CommentListResponse = {
  items: CommentResponse[];
  page: number;
  limit: number;
  total: number;
};
