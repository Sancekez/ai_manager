import { Router } from 'express';
import {
  getConversationsController,
  getMessagesController,
  updateConversationController,
} from './messages.controller';
import { authMiddleware } from '../auth/auth.middleware';

const router = Router();

router.use(authMiddleware);

router.get('/:clientId/conversations', getConversationsController);
router.get('/:clientId/conversations/:id/messages', getMessagesController);
router.patch('/:clientId/conversations/:id', updateConversationController);

export { router as messagesRoutes };
