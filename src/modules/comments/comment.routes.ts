import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { commentController } from './comment.controller';

const router = Router();

router.get('/', authMiddleware.requireAuth, commentController.list);
router.get('/:id', authMiddleware.requireAuth, commentController.getById);
router.post('/', authMiddleware.requireAuth, commentController.create);
router.patch('/:id', authMiddleware.requireAuth, commentController.update);
router.delete('/:id', authMiddleware.requireAuth, commentController.remove);

export const commentRoutes = router;
