import { Visibility } from '@prisma/client';
import { Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { parseNumber, toSingleString } from '../../common/utils/request';
import { noteService } from './note.service';
import { CreateNoteInput, NoteQuery, UpdateNoteInput } from './note.types';

const parseVisibility = (value: string | undefined): Visibility | undefined => {
  if (!value) {
    return undefined;
  }

  return value.toUpperCase() as Visibility;
};

export const noteController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const query: NoteQuery = {
      page: parseNumber(req.query.page as string | undefined),
      limit: parseNumber(req.query.limit as string | undefined),
      userId: req.userId!, // Always scope to authenticated user from JWT
      visibility: parseVisibility(req.query.visibility as string | undefined),
      search: req.query.search as string | undefined,
    };

    const data = await noteService.list(query);
    res.status(200).json({ success: true, data });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const data = await noteService.getById(toSingleString(req.params.id));
    res.status(200).json({ success: true, data });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const data = await noteService.create(req.body as CreateNoteInput, req.userId ?? '');
    res.status(201).json({ success: true, data });
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const data = await noteService.update(toSingleString(req.params.id), req.body as UpdateNoteInput, req.userId ?? '');
    res.status(200).json({ success: true, data });
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    await noteService.remove(toSingleString(req.params.id), req.userId ?? '');
    res.status(204).send();
  }),
};
