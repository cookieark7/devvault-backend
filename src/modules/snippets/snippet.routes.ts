import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { snippetController } from './snippet.controller';

const router = Router();

router.get('/', authMiddleware.requireAuth, snippetController.list);
router.get('/:id', authMiddleware.requireAuth, snippetController.getById);
router.post('/', authMiddleware.requireAuth, snippetController.create);
router.patch('/:id', authMiddleware.requireAuth, snippetController.update);
router.delete('/:id', authMiddleware.requireAuth, snippetController.remove);

export const snippetRoutes = router;
