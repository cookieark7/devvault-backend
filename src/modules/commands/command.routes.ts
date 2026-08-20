import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { commandController } from './command.controller';

const router = Router();

router.get('/', authMiddleware.requireAuth, commandController.list);
router.get('/:id', authMiddleware.requireAuth, commandController.getById);
router.post('/', authMiddleware.requireAuth, commandController.create);
router.patch('/:id', authMiddleware.requireAuth, commandController.update);
router.delete('/:id', authMiddleware.requireAuth, commandController.remove);

export const commandRoutes = router;
