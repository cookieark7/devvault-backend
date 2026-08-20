import { Visibility } from '@prisma/client';
import { Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { parseNumber, toSingleString } from '../../common/utils/request';
import { bookmarkService } from './bookmark.service';
import { BookmarkQuery, CreateBookmarkInput, UpdateBookmarkInput } from './bookmark.types';

const parseVisibility = (value: string | undefined): Visibility | undefined => {
  if (!value) {
    return undefined;
  }

  return value.toUpperCase() as Visibility;
};

export const bookmarkController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const query: BookmarkQuery = {
      page: parseNumber(req.query.page as string | undefined),
      limit: parseNumber(req.query.limit as string | undefined),
      userId: req.userId!, // Always scope to authenticated user from JWT
      visibility: parseVisibility(req.query.visibility as string | undefined),
      search: req.query.search as string | undefined,
    };

    const data = await bookmarkService.list(query);
    res.status(200).json({ success: true, data });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const data = await bookmarkService.getById(toSingleString(req.params.id));
    res.status(200).json({ success: true, data });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const data = await bookmarkService.create(req.body as CreateBookmarkInput, req.userId ?? '');
    res.status(201).json({ success: true, data });
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const data = await bookmarkService.update(
      toSingleString(req.params.id),
      req.body as UpdateBookmarkInput,
      req.userId ?? '',
    );
    res.status(200).json({ success: true, data });
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    await bookmarkService.remove(toSingleString(req.params.id), req.userId ?? '');
    res.status(204).send();
  }),
};
