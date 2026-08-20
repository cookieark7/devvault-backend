import { Router } from 'express';
import { authMiddleware } from '../../middleware/auth.middleware';
import { tagController } from './tag.controller';

const router = Router();

router.get('/', authMiddleware.requireAuth, tagController.list);
router.get('/:id', authMiddleware.requireAuth, tagController.getById);
router.post('/', authMiddleware.requireAuth, tagController.create);
router.patch('/:id', authMiddleware.requireAuth, tagController.update);
router.delete('/:id', authMiddleware.requireAuth, tagController.remove);
router.post('/:id/snippets/:snippetId', authMiddleware.requireAuth, tagController.attachToSnippet);
router.delete('/:id/snippets/:snippetId', authMiddleware.requireAuth, tagController.detachFromSnippet);
router.post('/:id/bookmarks/:bookmarkId', authMiddleware.requireAuth, tagController.attachToBookmark);
router.delete('/:id/bookmarks/:bookmarkId', authMiddleware.requireAuth, tagController.detachFromBookmark);
router.post('/:id/notes/:noteId', authMiddleware.requireAuth, tagController.attachToNote);
router.delete('/:id/notes/:noteId', authMiddleware.requireAuth, tagController.detachFromNote);
router.post('/:id/commands/:commandId', authMiddleware.requireAuth, tagController.attachToCommand);
router.delete('/:id/commands/:commandId', authMiddleware.requireAuth, tagController.detachFromCommand);
router.post('/:id/prompts/:promptId', authMiddleware.requireAuth, tagController.attachToPrompt);
router.delete('/:id/prompts/:promptId', authMiddleware.requireAuth, tagController.detachFromPrompt);

export const tagRoutes = router;
