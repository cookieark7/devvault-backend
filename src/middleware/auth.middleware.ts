import { Role } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import { AppError } from '../common/errors';
import { apiKeyUtils } from '../common/utils/apiKey';
import { tokenUtils } from '../common/utils/token';
import { apiKeyService } from '../modules/api-keys/api-key.service';

const getBearerToken = (req: Request): string | null => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }

  return header.slice('Bearer '.length).trim();
};

const requireAuth = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
  const token = getBearerToken(req);
  if (!token) {
    next(new AppError('Unauthorized: missing bearer token.', 401));
    return;
  }

  // API-key path (`dv_live_…`): hash → active-key lookup → owner + role.
  if (apiKeyUtils.isApiKey(token)) {
    try {
      const verified = await apiKeyService.verify(token);
      if (!verified) {
        next(new AppError('Unauthorized: invalid, revoked, or expired API key.', 401));
        return;
      }

      req.userId = verified.userId;
      req.userRole = verified.role;
      req.authType = 'apikey';
      next();
    } catch {
      next(new AppError('Unauthorized: could not verify API key.', 401));
    }
    return;
  }

  // JWT path (dashboard access token).
  try {
    const payload = tokenUtils.verifyAccessToken(token);
    req.userId = payload.sub;
    req.userRole = payload.role;
    req.authType = 'jwt';
    next();
  } catch {
    next(new AppError('Unauthorized: invalid or expired access token.', 401));
  }
};

const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.userRole || !roles.includes(req.userRole)) {
      next(new AppError('Forbidden: insufficient role.', 403));
      return;
    }

    next();
  };

export const authMiddleware = {
  requireAuth,
  requireRole,
};
