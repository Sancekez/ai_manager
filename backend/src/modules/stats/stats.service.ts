import { prisma } from '../../config/database';
import { AppError } from '../../shared/errors/AppError';
import { subDays, startOfDay, format } from 'date-fns';

async function verifyClientOwnership(clientId: string, userId: string) {
  const client = await prisma.client.findFirst({
    where: { id: clientId, deletedAt: null },
  });
  if (!client) {
    throw new AppError('Клиент не найден', 404);
  }
  if (client.userId !== userId) {
    throw new AppError('Доступ запрещён', 403);
  }
  return client;
}

export async function getStats(clientId: string, userId: string, period: '7d' | '30d') {
  await verifyClientOwnership(clientId, userId);

  const days = period === '7d' ? 7 : 30;
  const startDate = subDays(startOfDay(new Date()), days - 1);

  // Get daily stats for the period
  const dailyStats = await prisma.dailyStats.findMany({
    where: {
      clientId,
      date: { gte: startDate },
    },
    orderBy: { date: 'asc' },
  });

  // Calculate summary
  const summary = {
    totalMessages: 0,
    botAnswered: 0,
    humanAnswered: 0,
    offHoursMessages: 0,
    offHoursAnswered: 0,
    handoffCount: 0,
    newConversations: 0,
    avgResponseMs: 0,
    botRate: 0,
    offHoursRate: 0,
  };

  let totalResponseMs = 0;
  let responseMsCount = 0;

  for (const stat of dailyStats) {
    summary.totalMessages += stat.totalMessages;
    summary.botAnswered += stat.botMessages;
    summary.humanAnswered += stat.humanMessages;
    summary.offHoursMessages += stat.offHoursMessages;
    summary.offHoursAnswered += stat.offHoursBotReplies;
    summary.handoffCount += stat.handoffCount;
    summary.newConversations += stat.newConversations;

    if (stat.avgResponseMs > 0) {
      totalResponseMs += stat.avgResponseMs;
      responseMsCount++;
    }
  }

  summary.avgResponseMs = responseMsCount > 0 ? Math.round(totalResponseMs / responseMsCount) : 0;
  summary.botRate =
    summary.totalMessages > 0
      ? Math.round((summary.botAnswered / summary.totalMessages) * 100)
      : 0;
  summary.offHoursRate =
    summary.offHoursMessages > 0
      ? Math.round((summary.offHoursAnswered / summary.offHoursMessages) * 100)
      : 0;

  // Hourly distribution — aggregate from messages directly
  const hourlyDistribution = await getHourlyDistribution(clientId, startDate);

  // Daily trend
  const dailyTrend = dailyStats.map((stat) => ({
    date: format(stat.date, 'yyyy-MM-dd'),
    totalMessages: stat.totalMessages,
    botAnswered: stat.botMessages,
    humanAnswered: stat.humanMessages,
    newConversations: stat.newConversations,
  }));

  // Top metrics
  let bestDay = { date: '', messages: 0 };
  let worstDay = { date: '', messages: Infinity };
  let peakHourValue = 0;
  let peakHour = 0;

  for (const stat of dailyStats) {
    const dateStr = format(stat.date, 'yyyy-MM-dd');
    if (stat.totalMessages > bestDay.messages) {
      bestDay = { date: dateStr, messages: stat.totalMessages };
    }
    if (stat.totalMessages < worstDay.messages) {
      worstDay = { date: dateStr, messages: stat.totalMessages };
    }
  }

  if (worstDay.messages === Infinity) {
    worstDay = { date: '', messages: 0 };
  }

  for (const h of hourlyDistribution) {
    const total = h.bot + h.human;
    if (total > peakHourValue) {
      peakHourValue = total;
      peakHour = h.hour;
    }
  }

  return {
    summary,
    hourlyDistribution,
    dailyTrend,
    topMetrics: {
      bestDay,
      worstDay,
      peakHour,
    },
  };
}

async function getHourlyDistribution(
  clientId: string,
  startDate: Date,
): Promise<Array<{ hour: number; bot: number; human: number }>> {
  // Initialize all 24 hours
  const hours: Array<{ hour: number; bot: number; human: number }> = Array.from(
    { length: 24 },
    (_, i) => ({ hour: i, bot: 0, human: 0 }),
  );

  // Query messages grouped by hour
  const messages = await prisma.message.findMany({
    where: {
      conversation: { clientId },
      createdAt: { gte: startDate },
    },
    select: {
      role: true,
      createdAt: true,
    },
  });

  for (const msg of messages) {
    const hour = msg.createdAt.getHours();
    if (msg.role === 'BOT') {
      hours[hour].bot++;
    } else if (msg.role === 'USER' || msg.role === 'HUMAN') {
      hours[hour].human++;
    }
  }

  return hours;
}
