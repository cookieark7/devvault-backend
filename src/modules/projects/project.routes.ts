import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { projectController } from './project.controller';

const router = Router();

router.use(authMiddleware.requireAuth);

router.post('/sync', projectController.sync);
router.put('/docs', projectController.uploadDoc); // create/overwrite a doc
router.get('/', projectController.list);
router.get('/:projectId', projectController.getTree);
router.get('/:projectId/docs/:docId', projectController.getDoc);
router.get('/:projectId/docs/:docId/raw', projectController.getDocRaw);
router.delete('/:projectId/docs/:docId', projectController.deleteDoc);

export { router as projectRoutes };
