import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { apiKeyController } from './api-key.controller';

const router = Router();

// All API-key management requires an authenticated session.
router.use(authMiddleware.requireAuth);

router.get('/', apiKeyController.list);
router.post('/', apiKeyController.create);
router.delete('/:id', apiKeyController.remove);

export const apiKeyRoutes = router;
