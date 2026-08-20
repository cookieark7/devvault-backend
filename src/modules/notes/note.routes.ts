import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { noteController } from './note.controller';

const router = Router();

router.get('/', authMiddleware.requireAuth, noteController.list);
router.get('/:id', authMiddleware.requireAuth, noteController.getById);
router.post('/', authMiddleware.requireAuth, noteController.create);
router.patch('/:id', authMiddleware.requireAuth, noteController.update);
router.delete('/:id', authMiddleware.requireAuth, noteController.remove);

export const noteRoutes = router;
