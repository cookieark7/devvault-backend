import { NextFunction, Request, Response } from 'express';

export const requestLogger = (req: Request, _res: Response, next: NextFunction): void => {
  // req.startTime = Date.now();
  next();
};
