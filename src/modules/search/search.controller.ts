import { Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { searchService } from './search.service';

const parseLimit = (value: any): number => {
  const limit = parseInt(value, 10);
  return isNaN(limit) || limit < 1 ? 20 : Math.min(limit, 100);
};

export const searchController = {
  search: asyncHandler(async (req: Request, res: Response) => {
    const query = (req.query.q || req.query.query) as string;
    const limit = parseLimit(req.query.limit);

    if (!query) {
      res.status(400).json({ success: false, message: 'Search query (q) is required' });
      return;
    }

    const data = await searchService.searchAll(req.userId!, query, limit);
    res.status(200).json({ success: true, data });
  }),

  semantic: asyncHandler(async (req: Request, res: Response) => {
    const query = (req.query.q || req.query.query) as string;
    const limit = parseLimit(req.query.limit);
    const types = req.query.types as string | undefined;

    if (!query) {
      res.status(400).json({ success: false, message: 'Search query (q) is required' });
      return;
    }

    const data = await searchService.semanticSearch(req.userId!, query, limit, types);
    res.status(200).json({ success: true, data });
  }),

  history: asyncHandler(async (req: Request, res: Response) => {
    const limit = parseLimit(req.query.limit);
    const data = await searchService.getHistory(req.userId!, limit);
    res.status(200).json({ success: true, data });
  }),
};
