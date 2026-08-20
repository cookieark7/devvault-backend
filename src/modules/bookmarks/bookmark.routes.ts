import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { bookmarkController } from './bookmark.controller';

const router = Router();

router.get('/', authMiddleware.requireAuth, bookmarkController.list);
router.get('/:id', authMiddleware.requireAuth, bookmarkController.getById);
router.post('/', authMiddleware.requireAuth, bookmarkController.create);
router.patch('/:id', authMiddleware.requireAuth, bookmarkController.update);
router.delete('/:id', authMiddleware.requireAuth, bookmarkController.remove);

export const bookmarkRoutes = router;
