import { Router } from 'express';
import {
  loginController,
  refreshController,
  logoutController,
  getMeController,
} from './auth.controller';
import { authMiddleware } from './auth.middleware';

const router = Router();

router.post('/login', loginController);
router.post('/refresh', refreshController);
router.post('/logout', logoutController);
router.get('/me', authMiddleware, getMeController);

export { router as authRoutes };
