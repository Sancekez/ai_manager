import { Router } from 'express';
import {
  getFaqsController,
  createFaqController,
  updateFaqController,
  deleteFaqController,
  toggleFaqController,
} from './faq.controller';
import { authMiddleware } from '../auth/auth.middleware';

const router = Router();

router.use(authMiddleware);

router.get('/:clientId/faq', getFaqsController);
router.post('/:clientId/faq', createFaqController);
router.patch('/:clientId/faq/:id', updateFaqController);
router.delete('/:clientId/faq/:id', deleteFaqController);
router.patch('/:clientId/faq/:id/toggle', toggleFaqController);

export { router as faqRoutes };
