import { Router } from 'express';
import { verifyWebhook, handleWebhook, testWebhook } from './webhook.controller';

const router = Router();

router.get('/', verifyWebhook);
router.post('/', handleWebhook);
router.post('/test', testWebhook);

export { router as webhookRoutes };
