import { Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { toSingleString } from '../../common/utils/request';
import { apiKeyService } from './api-key.service';
import { CreateApiKeyInput } from './api-key.types';

export const apiKeyController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const data = await apiKeyService.list(req.userId ?? '');
    res.status(200).json({ success: true, data });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const data = await apiKeyService.create(req.body as CreateApiKeyInput, req.userId ?? '');
    res.status(201).json({ success: true, data });
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    await apiKeyService.revoke(toSingleString(req.params.id), req.userId ?? '');
    res.status(204).send();
  }),
};
