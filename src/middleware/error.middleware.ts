import { NextFunction, Request, Response } from 'express';
import { AppError } from '../common/errors';

const isPrismaKnownError = (error: unknown): error is { code: string; meta?: unknown } => {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string'
  );
};

const handlePrismaError = (error: { code: string; meta?: unknown }): AppError | null => {
  if (error.code === 'P2002') {
    return new AppError('Unique field already exists.', 409, error.meta);
  }

  if (error.code === 'P2025') {
    return new AppError('Record not found.', 404, error.meta);
  }

  return null;
};

export const errorMiddleware = (
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  if (isPrismaKnownError(error)) {
    const mapped = handlePrismaError(error);
    if (mapped) {
      res.status(mapped.statusCode).json({
        success: false,
        message: mapped.message,
        details: mapped.details,
        path: req.originalUrl,
      });
      return;
    }
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
      details: error.details,
      path: req.originalUrl,
    });
    return;
  }

  console.error('[Unhandled Error]', error);

  res.status(500).json({
    success: false,
    message: 'Internal server error',
    path: req.originalUrl,
  });
};
