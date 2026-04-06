import { Router } from 'express';
import {
  getClientsController,
  getClientController,
  createClientController,
  updateClientController,
  deleteClientController,
  toggleBotController,
} from './clients.controller';
import { authMiddleware } from '../auth/auth.middleware';

const router = Router();

router.use(authMiddleware);

router.get('/', getClientsController);
router.post('/', createClientController);
router.get('/:id', getClientController);
router.patch('/:id', updateClientController);
router.delete('/:id', deleteClientController);
router.patch('/:id/toggle-bot', toggleBotController);

export { router as clientsRoutes };
