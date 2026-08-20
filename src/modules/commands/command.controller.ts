import { Platform, Visibility } from '@prisma/client';
import { Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { commandService } from './command.service';
import { CreateCommandInput, CommandQuery, UpdateCommandInput } from './command.types';

const parseNumber = (value: string | undefined): number | undefined => {
  if (value === undefined) return undefined;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? undefined : parsed;
};

const parsePlatform = (value: string | undefined): Platform | undefined => {
  if (!value) return undefined;
  return value.toUpperCase().replace('-', '_') as Platform;
};

const parseVisibility = (value: string | undefined): Visibility | undefined => {
  if (!value) return undefined;
  return value.toUpperCase() as Visibility;
};

const toSingleString = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
};

export const commandController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const query: CommandQuery = {
      page: parseNumber(req.query.page as string | undefined),
      limit: parseNumber(req.query.limit as string | undefined),
      userId: req.userId!, // Always scope to authenticated user from JWT
      platform: parsePlatform(req.query.platform as string | undefined),
      visibility: parseVisibility(req.query.visibility as string | undefined),
      search: req.query.search as string | undefined,
    };

    const result = await commandService.list(query);
    res.status(200).json({ success: true, data: result });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const data = await commandService.getById(toSingleString(req.params.id));
    res.status(200).json({ success: true, data });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const payload = req.body as CreateCommandInput;
    const data = await commandService.create(payload, req.userId ?? '');
    res.status(201).json({ success: true, data });
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const payload = req.body as UpdateCommandInput;
    const data = await commandService.update(toSingleString(req.params.id), payload, req.userId ?? '');
    res.status(200).json({ success: true, data });
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    await commandService.remove(toSingleString(req.params.id), req.userId ?? '');
    res.status(204).send();
  }),
};
