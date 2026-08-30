import cors, { CorsOptions } from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import { AppError } from './common/errors';
import { config } from './config';
import { errorMiddleware } from './middleware/error.middleware';
import { requestLogger } from './middleware/requestLogger';
import { rateLimiter } from './middleware/rateLimiter';
import { apiKeyRoutes } from './modules/api-keys/api-key.routes';
import { authRoutes } from './modules/auth/auth.routes';
import { bookmarkRoutes } from './modules/bookmarks/bookmark.routes';
import { collectionRoutes } from './modules/collections/collection.routes';
import { commentRoutes } from './modules/comments/comment.routes';
import { noteRoutes } from './modules/notes/note.routes';
import { snippetRoutes } from './modules/snippets/snippet.routes';
import { starRoutes } from './modules/stars/star.routes';
import { tagRoutes } from './modules/tags/tag.routes';
import { userRoutes } from './modules/users/user.routes';
import { commandRoutes } from './modules/commands/command.routes';
import { promptRoutes } from './modules/prompts/prompt.routes';
import { searchRoutes } from './modules/search/search.routes';
import { projectRoutes } from './modules/projects/project.routes';

export const createApp = () => {
  const app = express();
  const allowedOrigins = config.corsOrigins;

  const corsOptions: CorsOptions = {
    origin(origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) {
      // Allow same-origin tools (curl/Postman) without Origin header.
      if (!origin) {
        callback(null, true);
        return;
      }

      if (allowedOrigins.length === 0 && config.nodeEnv !== 'production') {
        callback(null, true);
        return;
      }

      if (allowedOrigins.includes(origin) || origin.startsWith('chrome-extension://')) {
        callback(null, true);
        return;
      }

      callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  };

  app.use(cors(corsOptions));
  // Raise the JSON limit above the 100kb default so markdown docs (up to ~1 MB)
  // can be uploaded through the knowledge-hub write endpoint.
  app.use(express.json({ limit: '2mb' }));
  app.use(requestLogger);
  app.use(rateLimiter);

  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ success: true, message: 'ok' });
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/api-keys', apiKeyRoutes);
  app.use('/api/v1/users', userRoutes);
  app.use('/api/v1/collections', collectionRoutes);
  app.use('/api/v1/tags', tagRoutes);
  app.use('/api/v1/snippets', snippetRoutes);
  app.use('/api/v1/bookmarks', bookmarkRoutes);
  app.use('/api/v1/notes', noteRoutes);
  app.use('/api/v1/comments', commentRoutes);
  app.use('/api/v1/stars', starRoutes);
  app.use('/api/v1/commands', commandRoutes);
  app.use('/api/v1/prompts', promptRoutes);
  app.use('/api/v1/search', searchRoutes);
  app.use('/api/v1/projects', projectRoutes);

  app.use((req: Request, _res: Response, next: NextFunction) => {
    next(new AppError(`Route ${req.method} ${req.originalUrl} not found`, 404));
  });

  app.use(errorMiddleware);

  return app;
};
