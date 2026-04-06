import { Worker, Job } from 'bullmq';
import { prisma } from '../../config/database';
import { bullMQConnection } from '../../config/redis';
import { logger } from '../../shared/logger';
import { generateResponse } from '../ai/ai.service';
import { buildSystemPrompt, buildConversationHistory } from './bot.prompts';
import { sendInstagramMessage } from './bot.service';
import { MessageJob } from '../webhook/webhook.service';
import { toZonedTime } from 'date-fns-tz';
import { startOfDay } from 'date-fns';

const ALMATY_TZ = 'Asia/Almaty';
const HANDOFF_MESSAGE = 'Я передаю ваш вопрос менеджеру. Он свяжется с вами в ближайшее время.';

const PLAN_LIMITS: Record<string, number> = {
  TRIAL: 100,
  STARTER: 1000,
  PRO: Infinity,
};

function isOffHours(workdayStart: number, workdayEnd: number): boolean {
  const now = toZonedTime(new Date(), ALMATY_TZ);
  const hour = now.getHours();

  if (workdayStart < workdayEnd) {
    // Normal schedule: e.g. 9-21
    return hour < workdayStart || hour >= workdayEnd;
  } else {
    // Overnight schedule: e.g. 21-9
    return hour >= workdayEnd && hour < workdayStart;
  }
}

async function checkPlanLimit(clientId: string, plan: string): Promise<boolean> {
  const limit = PLAN_LIMITS[plan];
  if (limit === Infinity) return true;

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const botMessageCount = await prisma.message.count({
    where: {
      conversation: { clientId },
      role: 'BOT',
      createdAt: { gte: startOfMonth },
    },
  });

  if (botMessageCount >= limit) {
    logger.warn(`Plan limit reached for client ${clientId}: ${botMessageCount}/${limit} (${plan})`);
    return false;
  }

  if (botMessageCount >= limit * 0.8) {
    logger.warn(`Plan limit 80% warning for client ${clientId}: ${botMessageCount}/${limit} (${plan})`);
  }

  return true;
}

async function updateDailyStats(
  clientId: string,
  isBot: boolean,
  isOff: boolean,
  isHandoff: boolean,
  isNewConversation: boolean,
  responseMs: number,
  tokensUsed: number,
): Promise<void> {
  const today = startOfDay(new Date());

  await prisma.dailyStats.upsert({
    where: { clientId_date: { clientId, date: today } },
    create: {
      clientId,
      date: today,
      totalMessages: 1,
      botMessages: isBot ? 1 : 0,
      humanMessages: isBot ? 0 : 1,
      offHoursMessages: isOff ? 1 : 0,
      offHoursBotReplies: isBot && isOff ? 1 : 0,
      handoffCount: isHandoff ? 1 : 0,
      newConversations: isNewConversation ? 1 : 0,
      avgResponseMs: responseMs,
      totalTokensUsed: tokensUsed,
    },
    update: {
      totalMessages: { increment: 1 },
      botMessages: isBot ? { increment: 1 } : undefined,
      humanMessages: isBot ? undefined : { increment: 1 },
      offHoursMessages: isOff ? { increment: 1 } : undefined,
      offHoursBotReplies: isBot && isOff ? { increment: 1 } : undefined,
      handoffCount: isHandoff ? { increment: 1 } : undefined,
      newConversations: isNewConversation ? { increment: 1 } : undefined,
      totalTokensUsed: { increment: tokensUsed },
    },
  });
}

async function processMessage(job: Job<MessageJob>): Promise<void> {
  const { clientId, igUserId, igMessageId, text } = job.data;

  logger.info(`Processing message for client ${clientId} from ${igUserId}`);

  // 1. Get Client with FAQ
  const client = await prisma.client.findFirst({
    where: { id: clientId, deletedAt: null },
    include: {
      faqs: {
        where: { isActive: true },
        orderBy: { priority: 'asc' },
      },
    },
  });

  if (!client) {
    logger.warn(`Client not found: ${clientId}`);
    return;
  }

  // 2. Check botEnabled
  if (!client.botEnabled) {
    logger.info(`Bot disabled for client ${clientId}, skipping`);
    return;
  }

  // 3. Check offHoursOnly
  const offHours = isOffHours(client.workdayStart, client.workdayEnd);
  if (client.offHoursOnly && !offHours) {
    logger.info(`Off-hours only mode, currently working hours, skipping for client ${clientId}`);
    return;
  }

  // 4. Check plan limit
  const withinLimit = await checkPlanLimit(clientId, client.plan);
  if (!withinLimit) {
    logger.info(`Plan limit exceeded for client ${clientId}, skipping`);
    return;
  }

  // 5. Find or create conversation
  let isNewConversation = false;
  let conversation = await prisma.conversation.findUnique({
    where: { clientId_igUserId: { clientId, igUserId } },
  });

  if (!conversation) {
    conversation = await prisma.conversation.create({
      data: { clientId, igUserId },
    });
    isNewConversation = true;
    logger.info(`New conversation created for client ${clientId}, user ${igUserId}`);
  }

  // Check if conversation is handed off
  if (conversation.handedOff) {
    logger.info(`Conversation ${conversation.id} is handed off, skipping bot response`);
    // Still save the user message
    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        role: 'USER',
        content: text,
        igMessageId,
        isOffHours: offHours,
      },
    });
    return;
  }

  // 6. Save incoming message
  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      role: 'USER',
      content: text,
      igMessageId,
      isOffHours: offHours,
    },
  });

  // 7. Load last 10 messages for context
  const recentMessages = await prisma.message.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: 'asc' },
    take: 10,
    select: { role: true, content: true },
  });

  // 8. Build system prompt and conversation history
  const systemPrompt = buildSystemPrompt(client, client.faqs);
  const history = buildConversationHistory(
    recentMessages.slice(0, -1), // Exclude the message we just saved (it goes as userMessage)
  );

  // 9. Generate AI response
  const aiResponse = await generateResponse(systemPrompt, history, text);

  // 10. Check for handoff
  let isHandoff = false;
  let responseText = aiResponse.content;

  try {
    const parsed = JSON.parse(aiResponse.content) as Record<string, unknown>;
    if (parsed.handoff === true) {
      isHandoff = true;
      responseText = HANDOFF_MESSAGE;

      await prisma.conversation.update({
        where: { id: conversation.id },
        data: { handedOff: true, status: 'HANDED_OFF' },
      });

      logger.info(`Handoff triggered for conversation ${conversation.id}`);
    }
  } catch {
    // Not JSON, use as-is (normal response)
  }

  // 11. Save bot message
  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      role: 'BOT',
      content: responseText,
      isOffHours: offHours,
      aiModel: 'claude-haiku-4-5-20251001',
      aiTokensUsed: aiResponse.inputTokens + aiResponse.outputTokens,
      aiLatencyMs: aiResponse.latencyMs,
    },
  });

  // 12. Send to Instagram
  try {
    await sendInstagramMessage(client.igAccessToken, igUserId, responseText);
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    logger.error(`Failed to send Instagram message: ${error.message}`);
    // Don't throw — the message is saved in DB, just delivery failed
  }

  // 13. Update daily stats
  await updateDailyStats(
    clientId,
    true,
    offHours,
    isHandoff,
    isNewConversation,
    aiResponse.latencyMs,
    aiResponse.inputTokens + aiResponse.outputTokens,
  );

  logger.info(
    `Message processed for client ${clientId}: response=${responseText.substring(0, 50)}...`,
  );
}

export function startBotProcessor(): Worker<MessageJob> {
  const worker = new Worker<MessageJob>(
    'message-processing',
    async (job) => {
      await processMessage(job);
    },
    {
      ...bullMQConnection,
      concurrency: 5,
    },
  );

  worker.on('completed', (job) => {
    logger.debug(`Job ${job.id} completed`);
  });

  worker.on('failed', (job, err) => {
    logger.error(`Job ${job?.id} failed: ${err.message}`);
  });

  return worker;
}

// Test endpoint handler — processes message directly without Instagram
export async function processTestMessage(
  clientId: string,
  userMessage: string,
): Promise<{ botResponse: string; tokensUsed: number; latencyMs: number }> {
  const client = await prisma.client.findFirst({
    where: { id: clientId, deletedAt: null },
    include: {
      faqs: {
        where: { isActive: true },
        orderBy: { priority: 'asc' },
      },
    },
  });

  if (!client) {
    throw new Error(`Client not found: ${clientId}`);
  }

  const systemPrompt = buildSystemPrompt(client, client.faqs);

  // Get or create a test conversation
  const testIgUserId = 'test_user_dev';
  let conversation = await prisma.conversation.findUnique({
    where: { clientId_igUserId: { clientId, igUserId: testIgUserId } },
  });

  if (!conversation) {
    conversation = await prisma.conversation.create({
      data: { clientId, igUserId: testIgUserId },
    });
  }

  // Save user message
  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      role: 'USER',
      content: userMessage,
      isOffHours: false,
    },
  });

  // Load recent messages for context
  const recentMessages = await prisma.message.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: 'asc' },
    take: 10,
    select: { role: true, content: true },
  });

  const history = buildConversationHistory(recentMessages.slice(0, -1));

  const aiResponse = await generateResponse(systemPrompt, history, userMessage);

  // Save bot response
  await prisma.message.create({
    data: {
      conversationId: conversation.id,
      role: 'BOT',
      content: aiResponse.content,
      isOffHours: false,
      aiModel: 'claude-haiku-4-5-20251001',
      aiTokensUsed: aiResponse.inputTokens + aiResponse.outputTokens,
      aiLatencyMs: aiResponse.latencyMs,
    },
  });

  return {
    botResponse: aiResponse.content,
    tokensUsed: aiResponse.inputTokens + aiResponse.outputTokens,
    latencyMs: aiResponse.latencyMs,
  };
}
