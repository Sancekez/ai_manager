import cron from 'node-cron';
import { prisma } from '../config/database';
import { logger } from '../shared/logger';
import { startOfDay } from 'date-fns';

async function aggregateDailyStats(): Promise<void> {
  logger.info('Running stats aggregation job');

  try {
    const activeClients = await prisma.client.findMany({
      where: { botEnabled: true, deletedAt: null },
      select: { id: true, igUsername: true },
    });

    const today = startOfDay(new Date());

    for (const client of activeClients) {
      try {
        const startOfToday = today;
        const endOfToday = new Date(today.getTime() + 24 * 60 * 60 * 1000);

        const messages = await prisma.message.findMany({
          where: {
            conversation: { clientId: client.id },
            createdAt: {
              gte: startOfToday,
              lt: endOfToday,
            },
          },
          select: {
            role: true,
            isOffHours: true,
            aiTokensUsed: true,
            aiLatencyMs: true,
          },
        });

        const totalMessages = messages.length;
        const botMessages = messages.filter((m) => m.role === 'BOT').length;
        const humanMessages = messages.filter((m) => m.role === 'HUMAN').length;
        const offHoursMessages = messages.filter((m) => m.isOffHours).length;
        const offHoursBotReplies = messages.filter(
          (m) => m.isOffHours && m.role === 'BOT',
        ).length;

        // Count handoffs from conversations
        const handoffCount = await prisma.conversation.count({
          where: {
            clientId: client.id,
            handedOff: true,
            updatedAt: { gte: startOfToday, lt: endOfToday },
          },
        });

        // Count new conversations
        const newConversations = await prisma.conversation.count({
          where: {
            clientId: client.id,
            createdAt: { gte: startOfToday, lt: endOfToday },
          },
        });

        // Average response time
        const botMsgs = messages.filter(
          (m) => m.role === 'BOT' && m.aiLatencyMs !== null,
        );
        const avgResponseMs =
          botMsgs.length > 0
            ? Math.round(
                botMsgs.reduce((acc, m) => acc + (m.aiLatencyMs || 0), 0) /
                  botMsgs.length,
              )
            : 0;

        const totalTokensUsed = messages
          .filter((m) => m.aiTokensUsed !== null)
          .reduce((acc, m) => acc + (m.aiTokensUsed || 0), 0);

        await prisma.dailyStats.upsert({
          where: { clientId_date: { clientId: client.id, date: today } },
          create: {
            clientId: client.id,
            date: today,
            totalMessages,
            botMessages,
            humanMessages,
            offHoursMessages,
            offHoursBotReplies,
            handoffCount,
            newConversations,
            avgResponseMs,
            totalTokensUsed,
          },
          update: {
            totalMessages,
            botMessages,
            humanMessages,
            offHoursMessages,
            offHoursBotReplies,
            handoffCount,
            newConversations,
            avgResponseMs,
            totalTokensUsed,
          },
        });
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        logger.error(
          `Stats aggregation failed for client ${client.igUsername}: ${error.message}`,
        );
      }
    }

    logger.info(`Stats aggregation completed for ${activeClients.length} clients`);
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    logger.error(`Stats aggregation job failed: ${error.message}`);
  }
}

export function initCronJobs(): void {
  // Every 5 minutes
  cron.schedule('*/5 * * * *', () => {
    aggregateDailyStats().catch((err: Error) => {
      logger.error(`Stats cron error: ${err.message}`);
    });
  });

  logger.info('Stats cron job initialized (every 5 minutes)');
}
