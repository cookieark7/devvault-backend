import { Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { parseNumber, toSingleString } from '../../common/utils/request';
import { tagService } from './tag.service';
import { CreateTagInput, TagQuery, UpdateTagInput } from './tag.types';

export const tagController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const query: TagQuery = {
      page: parseNumber(req.query.page as string | undefined),
      limit: parseNumber(req.query.limit as string | undefined),
      userId: req.userId!, // Always scope to authenticated user from JWT
      search: req.query.search as string | undefined,
    };

    const data = await tagService.list(query);
    res.status(200).json({ success: true, data });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const data = await tagService.getById(toSingleString(req.params.id));
    res.status(200).json({ success: true, data });
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const data = await tagService.create(req.body as CreateTagInput, req.userId ?? '');
    res.status(201).json({ success: true, data });
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const data = await tagService.update(toSingleString(req.params.id), req.body as UpdateTagInput, req.userId ?? '');
    res.status(200).json({ success: true, data });
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    await tagService.remove(toSingleString(req.params.id), req.userId ?? '');
    res.status(204).send();
  }),

  attachToSnippet: asyncHandler(async (req: Request, res: Response) => {
    await tagService.attachTagToSnippet(
      toSingleString(req.params.id),
      toSingleString(req.params.snippetId),
      req.userId ?? '',
    );
    res.status(204).send();
  }),

  detachFromSnippet: asyncHandler(async (req: Request, res: Response) => {
    await tagService.detachTagFromSnippet(
      toSingleString(req.params.id),
      toSingleString(req.params.snippetId),
      req.userId ?? '',
    );
    res.status(204).send();
  }),

  attachToBookmark: asyncHandler(async (req: Request, res: Response) => {
    await tagService.attachTagToBookmark(
      toSingleString(req.params.id),
      toSingleString(req.params.bookmarkId),
      req.userId ?? '',
    );
    res.status(204).send();
  }),

  detachFromBookmark: asyncHandler(async (req: Request, res: Response) => {
    await tagService.detachTagFromBookmark(
      toSingleString(req.params.id),
      toSingleString(req.params.bookmarkId),
      req.userId ?? '',
    );
    res.status(204).send();
  }),

  attachToNote: asyncHandler(async (req: Request, res: Response) => {
    await tagService.attachTagToNote(
      toSingleString(req.params.id),
      toSingleString(req.params.noteId),
      req.userId ?? '',
    );
    res.status(204).send();
  }),

  detachFromNote: asyncHandler(async (req: Request, res: Response) => {
    await tagService.detachTagFromNote(
      toSingleString(req.params.id),
      toSingleString(req.params.noteId),
      req.userId ?? '',
    );
    res.status(204).send();
  }),

  attachToCommand: asyncHandler(async (req: Request, res: Response) => {
    await tagService.attachTagToCommand(
      toSingleString(req.params.id),
      toSingleString(req.params.commandId),
      req.userId ?? '',
    );
    res.status(204).send();
  }),

  detachFromCommand: asyncHandler(async (req: Request, res: Response) => {
    await tagService.detachTagFromCommand(
      toSingleString(req.params.id),
      toSingleString(req.params.commandId),
      req.userId ?? '',
    );
    res.status(204).send();
  }),

  attachToPrompt: asyncHandler(async (req: Request, res: Response) => {
    await tagService.attachTagToPrompt(
      toSingleString(req.params.id),
      toSingleString(req.params.promptId),
      req.userId ?? '',
    );
    res.status(204).send();
  }),

  detachFromPrompt: asyncHandler(async (req: Request, res: Response) => {
    await tagService.detachTagFromPrompt(
      toSingleString(req.params.id),
      toSingleString(req.params.promptId),
      req.userId ?? '',
    );
    res.status(204).send();
  }),
};
