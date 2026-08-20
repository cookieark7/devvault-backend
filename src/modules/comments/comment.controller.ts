import { Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { parseNumber, toSingleString } from '../../common/utils/request';
import { commentService } from './comment.service';
import { CommentQuery, CreateCommentInput, UpdateCommentInput } from './comment.types';

export const commentController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const query: CommentQuery = {
      page: parseNumber(req.query.page as string | undefined),
      limit: parseNumber(req.query.limit as string | undefined),
      snippetId: req.query.snippetId as string | undefined,
      userId: req.userId!, // Always scope to authenticated user from JWT
      parentId: req.query.parentId as string | undefined,
    };

    const data = await commentService.list(query);
    res.status(200).json({ success: true, data });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const data = await commentService.getById(toSingleString(req.params.id));
    res.status(200).json({ success: true, data });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const data = await commentService.create(req.body as CreateCommentInput, req.userId ?? '');
    res.status(201).json({ success: true, data });
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const data = await commentService.update(toSingleString(req.params.id), req.body as UpdateCommentInput, req.userId ?? '');
    res.status(200).json({ success: true, data });
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    await commentService.remove(toSingleString(req.params.id), req.userId ?? '');
    res.status(204).send();
  }),
};
