import { Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { toSingleString } from '../../common/utils/request';
import { projectService } from './project.service';
import { syncService } from './sync.service';

export const projectController = {
  sync: asyncHandler(async (req: Request, res: Response) => {
    // In per-user scope, a user syncs only their own folder.
    const data = await syncService.sync({ ownerUserId: req.userId });
    res.status(200).json({ success: true, data });
  }),

  list: asyncHandler(async (req: Request, res: Response) => {
    const data = await projectService.listProjects(req.userId!);
    res.status(200).json({ success: true, data });
  }),

  getTree: asyncHandler(async (req: Request, res: Response) => {
    const data = await projectService.getProjectTree(
      toSingleString(req.params.projectId),
      req.userId!,
    );
    res.status(200).json({ success: true, data });
  }),

  getDoc: asyncHandler(async (req: Request, res: Response) => {
    const data = await projectService.getDoc(
      toSingleString(req.params.projectId),
      toSingleString(req.params.docId),
      req.userId!,
    );
    res.status(200).json({ success: true, data });
  }),

  getDocRaw: asyncHandler(async (req: Request, res: Response) => {
    const data = await projectService.getDocRaw(
      toSingleString(req.params.projectId),
      toSingleString(req.params.docId),
      req.userId!,
    );
    res.status(200).json({ success: true, data });
  }),

  uploadDoc: asyncHandler(async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { project?: unknown; relPath?: unknown; content?: unknown };
    const data = await projectService.uploadDoc(req.userId!, {
      project: body.project,
      relPath: body.relPath,
      content: body.content,
    });
    res.status(201).json({ success: true, data });
  }),

  deleteDoc: asyncHandler(async (req: Request, res: Response) => {
    await projectService.deleteDoc(
      toSingleString(req.params.projectId),
      toSingleString(req.params.docId),
      req.userId!,
    );
    res.status(204).send();
  }),
};
