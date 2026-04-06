import { Router } from 'express';
import { getStatsController } from './stats.controller';
import { authMiddleware } from '../auth/auth.middleware';

const router = Router();

router.use(authMiddleware);

router.get('/:clientId/stats', getStatsController);

export { router as statsRoutes };
