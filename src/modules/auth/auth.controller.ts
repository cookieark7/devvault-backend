import { Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { authService } from './auth.service';
import { LoginInput, LogoutInput, RefreshInput, RegisterInput } from './auth.types';

export const authController = {
  register: asyncHandler(async (req: Request, res: Response) => {
    const data = await authService.register(req.body as RegisterInput);
    res.status(201).json({ success: true, data });
  }),

  login: asyncHandler(async (req: Request, res: Response) => {
    const data = await authService.login(req.body as LoginInput);
    res.status(200).json({ success: true, data });
  }),

  refresh: asyncHandler(async (req: Request, res: Response) => {
    const data = await authService.refresh(req.body as RefreshInput);
    res.status(200).json({ success: true, data });
  }),

  logout: asyncHandler(async (req: Request, res: Response) => {
    await authService.logout(req.body as LogoutInput);
    res.status(204).send();
  }),

  me: asyncHandler(async (req: Request, res: Response) => {
    const data = await authService.me(req.userId ?? '');
    res.status(200).json({ success: true, data });
  }),
};
