import { Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { toSingleString } from '../../common/utils/request';
import { projectService } from './project.service';
import { syncService } from './sync.service';

export const projectController = {
  sync: asyncHandler(async (_req: Request, res: Response) => {
    const data = await syncService.sync();
    res.status(200).json({ success: true, data });
  }),

  list: asyncHandler(async (_req: Request, res: Response) => {
    const data = await projectService.listProjects();
    res.status(200).json({ success: true, data });
  }),

  getTree: asyncHandler(async (req: Request, res: Response) => {
    const data = await projectService.getProjectTree(toSingleString(req.params.projectId));
    res.status(200).json({ success: true, data });
  }),

  getDoc: asyncHandler(async (req: Request, res: Response) => {
    const data = await projectService.getDoc(
      toSingleString(req.params.projectId),
      toSingleString(req.params.docId),
    );
    res.status(200).json({ success: true, data });
  }),

  getDocRaw: asyncHandler(async (req: Request, res: Response) => {
    const data = await projectService.getDocRaw(
      toSingleString(req.params.projectId),
      toSingleString(req.params.docId),
    );
    res.status(200).json({ success: true, data });
  }),
};
