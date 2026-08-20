import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { searchController } from './search.controller';

const router = Router();

router.use(authMiddleware.requireAuth);

router.get('/', searchController.search);
router.get('/semantic', searchController.semantic);
router.get('/history', searchController.history);

export { router as searchRoutes };
