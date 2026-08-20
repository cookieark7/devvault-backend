import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { starController } from './star.controller';

const router = Router();

router.get('/', authMiddleware.requireAuth, starController.list);
router.get('/:id', authMiddleware.requireAuth, starController.getById);
router.post('/', authMiddleware.requireAuth, starController.create);
router.delete('/:id', authMiddleware.requireAuth, starController.remove);

export const starRoutes = router;
