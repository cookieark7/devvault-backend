import { Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { cmdService } from './cmd.service';

export const cmdController = {
  ping: asyncHandler(async (_req: Request, res: Response) => {
    res.status(200).json({ success: true, data: cmdService.ping() });
  }),
};
