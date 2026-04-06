import { Queue } from 'bullmq';
import { prisma } from '../../config/database';
import { redis } from '../../config/redis';
import { bullMQConnection } from '../../config/redis';
import { logger } from '../../shared/logger';

export interface MessageJob {
  clientId: string;
  igUserId: string;
  igMessageId: string;
  text: string;
  timestamp: number;
}

const messageQueue = new Queue<MessageJob>('message-processing', bullMQConnection);

interface MessagingEvent {
  sender: { id: string };
  recipient: { id: string };
  timestamp: number;
  message?: {
    mid: string;
    text?: string;
    is_echo?: boolean;
  };
}

interface WebhookEntry {
  id: string;
  time: number;
  messaging?: MessagingEvent[];
}

interface WebhookBody {
  object: string;
  entry?: WebhookEntry[];
}

export async function processWebhookPayload(body: WebhookBody): Promise<void> {
  if (body.object !== 'instagram' && body.object !== 'page') {
    logger.warn(`Unknown webhook object type: ${body.object}`);
    return;
  }

  const entries = body.entry || [];

  for (const entry of entries) {
    const messagingEvents = entry.messaging || [];

    for (const event of messagingEvents) {
      try {
        await processMessagingEvent(event);
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        logger.error(`Error processing messaging event: ${error.message}`);
      }
    }
  }
}

async function processMessagingEvent(event: MessagingEvent): Promise<void> {
  if (!event.message) {
    return;
  }

  // Skip echo messages (messages sent by the page itself)
  if (event.message.is_echo) {
    logger.debug('Skipping echo message');
    return;
  }

  const messageId = event.message.mid;
  const text = event.message.text;

  if (!text) {
    logger.debug('Skipping non-text message');
    return;
  }

  // Deduplication check via Redis
  const dedupKey = `webhook:mid:${messageId}`;
  const exists = await redis.set(dedupKey, '1', 'EX', 86400, 'NX');
  if (!exists) {
    logger.debug(`Duplicate message skipped: ${messageId}`);
    return;
  }

  // Find client by igAccountId (recipient.id for incoming messages)
  const recipientId = event.recipient.id;
  const client = await prisma.client.findFirst({
    where: { igAccountId: recipientId, deletedAt: null },
  });

  if (!client) {
    logger.warn(`No client found for igAccountId: ${recipientId}`);
    return;
  }

  // Add job to BullMQ queue
  const jobData: MessageJob = {
    clientId: client.id,
    igUserId: event.sender.id,
    igMessageId: messageId,
    text: text.substring(0, 2000), // Limit to 2000 chars
    timestamp: event.timestamp,
  };

  await messageQueue.add('process-message', jobData, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 1000 },
    removeOnComplete: 100,
    removeOnFail: 1000,
  });

  logger.info(`Message queued for client ${client.igUsername}: mid=${messageId}`);
}
