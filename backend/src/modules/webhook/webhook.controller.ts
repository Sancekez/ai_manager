import { Request, Response, NextFunction } from 'express';
import { env } from '../../config/env';
import { logger } from '../../shared/logger';
import { verifyWebhookSignature } from './webhook.verifier';
import { processWebhookPayload } from './webhook.service';
import { processTestMessage } from '../bot/bot.processor';

export async function verifyWebhook(req: Request, res: Response) {
  const mode = req.query['hub.mode'] as string | undefined;
  const token = req.query['hub.verify_token'] as string | undefined;
  const challenge = req.query['hub.challenge'] as string | undefined;

  if (mode === 'subscribe' && token === env.META_WEBHOOK_VERIFY_TOKEN) {
    logger.info('Webhook verified successfully');
    res.status(200).send(challenge);
    return;
  }

  logger.warn('Webhook verification failed');
  res.status(403).json({ status: 'error', message: 'Verification failed' });
}

export async function handleWebhook(req: Request, res: Response) {
  // Return 200 IMMEDIATELY — Meta times out in 5 seconds
  res.status(200).json({ status: 'ok' });

  // Verify signature
  const signature = req.headers['x-hub-signature-256'] as string | undefined;
  if (signature && req.rawBody) {
    const isValid = verifyWebhookSignature(req.rawBody, signature);
    if (!isValid) {
      logger.warn('Invalid webhook signature');
      return;
    }
  }

  // Process asynchronously
  try {
    await processWebhookPayload(req.body);
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    logger.error(`Webhook processing error: ${error.message}`);
  }
}

export async function testWebhook(req: Request, res: Response, next: NextFunction) {
  try {
    if (env.NODE_ENV !== 'development') {
      res.status(403).json({ status: 'error', message: 'Доступно только в development режиме' });
      return;
    }

    const { clientId, userMessage } = req.body as { clientId?: string; userMessage?: string };
    if (!clientId || !userMessage) {
      res.status(400).json({ status: 'error', message: 'clientId и userMessage обязательны' });
      return;
    }

    const result = await processTestMessage(clientId, userMessage);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
