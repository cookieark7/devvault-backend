import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { collectionController } from './collection.controller';

const router = Router();

router.get('/', authMiddleware.requireAuth, collectionController.list);
router.get('/:id', authMiddleware.requireAuth, collectionController.getById);
router.post('/', authMiddleware.requireAuth, collectionController.create);
router.patch('/:id', authMiddleware.requireAuth, collectionController.update);
router.delete('/:id', authMiddleware.requireAuth, collectionController.remove);

export const collectionRoutes = router;
