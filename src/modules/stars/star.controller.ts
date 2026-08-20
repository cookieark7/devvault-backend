import { ResourceType } from '@prisma/client';
import { Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { parseNumber, toSingleString } from '../../common/utils/request';
import { starService } from './star.service';
import { CreateStarInput, StarQuery } from './star.types';

const parseResourceType = (value: string | undefined): ResourceType | undefined => {
  if (!value) {
    return undefined;
  }

  return value.toUpperCase() as ResourceType;
};

export const starController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const query: StarQuery = {
      page: parseNumber(req.query.page as string | undefined),
      limit: parseNumber(req.query.limit as string | undefined),
      userId: req.userId!, // Always scope to authenticated user from JWT
      resourceType: parseResourceType(req.query.resourceType as string | undefined),
    };

    const data = await starService.list(query);
    res.status(200).json({ success: true, data });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const data = await starService.getById(toSingleString(req.params.id));
    res.status(200).json({ success: true, data });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const data = await starService.create(req.body as CreateStarInput, req.userId ?? '');
    res.status(201).json({ success: true, data });
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    await starService.remove(toSingleString(req.params.id), req.userId ?? '');
    res.status(204).send();
  }),
};
