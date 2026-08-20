import { Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { userService } from './user.service';
import { CreateUserInput, UpdateUserInput, UserQuery } from './user.types';

const parseNumber = (value: string | undefined): number | undefined => {
  if (value === undefined) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isNaN(parsed) ? undefined : parsed;
};

const toSingleString = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }

  return value ?? '';
};

export const userController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const query: UserQuery = {
      page: parseNumber(req.query.page as string | undefined),
      limit: parseNumber(req.query.limit as string | undefined),
      search: req.query.search as string | undefined,
    };

    const result = await userService.list(query);
    res.status(200).json({ success: true, data: result });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const data = await userService.getById(toSingleString(req.params.id));
    res.status(200).json({ success: true, data });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const payload = req.body as CreateUserInput;
    const data = await userService.create(payload);
    res.status(201).json({ success: true, data });
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const payload = req.body as UpdateUserInput;
    const data = await userService.update(toSingleString(req.params.id), payload);
    res.status(200).json({ success: true, data });
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    await userService.remove(toSingleString(req.params.id));
    res.status(204).send();
  }),
};
