import { Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { parseNumber, toSingleString } from '../../common/utils/request';
import { collectionService } from './collection.service';
import { CollectionQuery, CreateCollectionInput, UpdateCollectionInput } from './collection.types';

export const collectionController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const query: CollectionQuery = {
      page: parseNumber(req.query.page as string | undefined),
      limit: parseNumber(req.query.limit as string | undefined),
      userId: req.userId!, // Always scope to authenticated user from JWT
      search: req.query.search as string | undefined,
    };

    const data = await collectionService.list(query);
    res.status(200).json({ success: true, data });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const data = await collectionService.getById(toSingleString(req.params.id));
    res.status(200).json({ success: true, data });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const data = await collectionService.create(req.body as CreateCollectionInput, req.userId ?? '');
    res.status(201).json({ success: true, data });
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const data = await collectionService.update(
      toSingleString(req.params.id),
      req.body as UpdateCollectionInput,
      req.userId ?? '',
    );
    res.status(200).json({ success: true, data });
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    await collectionService.remove(toSingleString(req.params.id), req.userId ?? '');
    res.status(204).send();
  }),
};
