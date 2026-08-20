import { NextFunction, Request, Response } from 'express';

export const validateMiddleware =
  <T>(validator: (body: unknown) => T) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    req.body = validator(req.body);
    next();
  };
