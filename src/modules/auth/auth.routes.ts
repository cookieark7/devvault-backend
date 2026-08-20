import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { authController } from './auth.controller';

const router = Router();

router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);
router.get('/me', authMiddleware.requireAuth, authController.me);

export const authRoutes = router;
