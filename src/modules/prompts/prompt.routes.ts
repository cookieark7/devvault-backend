import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { promptController } from './prompt.controller';

const router = Router();

router.get('/', authMiddleware.requireAuth, promptController.list);
router.get('/:id', authMiddleware.requireAuth, promptController.getById);
router.post('/', authMiddleware.requireAuth, promptController.create);
router.patch('/:id', authMiddleware.requireAuth, promptController.update);
router.delete('/:id', authMiddleware.requireAuth, promptController.remove);

export const promptRoutes = router;
