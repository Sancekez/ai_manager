import { prisma } from '../../config/database';
import { AppError } from '../../shared/errors/AppError';
import { encryptToken } from '../../shared/encryption';
import { logger } from '../../shared/logger';
import { CreateClientInput, UpdateClientInput } from './clients.validation';
import { subDays, startOfDay } from 'date-fns';

export async function getClients(userId: string) {
  const clients = await prisma.client.findMany({
    where: { userId, deletedAt: null },
    select: {
      id: true,
      igAccountId: true,
      igUsername: true,
      shopName: true,
      botEnabled: true,
      botName: true,
      offHoursOnly: true,
      plan: true,
      createdAt: true,
      dailyStats: {
        where: { date: startOfDay(new Date()) },
        select: {
          totalMessages: true,
          botMessages: true,
        },
        take: 1,
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return clients.map((c) => {
    const todayStats = c.dailyStats[0] || { totalMessages: 0, botMessages: 0 };
    const { dailyStats, ...rest } = c;
    return {
      ...rest,
      todayMessages: todayStats.totalMessages,
      todayBotMessages: todayStats.botMessages,
    };
  });
}

export async function getClient(clientId: string, userId: string) {
  const client = await prisma.client.findFirst({
    where: { id: clientId, deletedAt: null },
    select: {
      id: true,
      userId: true,
      igAccountId: true,
      igUsername: true,
      shopName: true,
      shopDescription: true,
      shopContacts: true,
      botEnabled: true,
      botName: true,
      offHoursOnly: true,
      workdayStart: true,
      workdayEnd: true,
      plan: true,
      monthlyMessageCount: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!client) {
    throw new AppError('Клиент не найден', 404);
  }
  if (client.userId !== userId) {
    throw new AppError('Доступ запрещён', 403);
  }

  const sevenDaysAgo = subDays(startOfDay(new Date()), 6);
  const stats = await prisma.dailyStats.findMany({
    where: {
      clientId,
      date: { gte: sevenDaysAgo },
    },
    orderBy: { date: 'asc' },
  });

  const { userId: _uid, ...clientData } = client;
  return { ...clientData, recentStats: stats };
}

export async function createClient(userId: string, input: CreateClientInput) {
  const existing = await prisma.client.findUnique({
    where: { igAccountId: input.igAccountId },
  });
  if (existing) {
    throw new AppError('Клиент с таким Instagram Account ID уже существует', 400);
  }

  const encrypted = encryptToken(input.igAccessToken);

  const client = await prisma.client.create({
    data: {
      userId,
      igAccountId: input.igAccountId,
      igUsername: input.igUsername,
      igAccessToken: encrypted,
      shopName: input.shopName,
      shopDescription: input.shopDescription,
      shopContacts: input.shopContacts,
    },
  });

  logger.info(`Client created: @${client.igUsername} by user ${userId}`);
  return client;
}

export async function updateClient(clientId: string, userId: string, input: UpdateClientInput) {
  const client = await prisma.client.findFirst({ where: { id: clientId, deletedAt: null } });
  if (!client) {
    throw new AppError('Клиент не найден', 404);
  }
  if (client.userId !== userId) {
    throw new AppError('Доступ запрещён', 403);
  }

  const data: Record<string, unknown> = { ...input };
  if (input.igAccessToken) {
    data.igAccessToken = encryptToken(input.igAccessToken);
  }

  const updated = await prisma.client.update({
    where: { id: clientId },
    data,
  });

  logger.info(`Client updated: @${updated.igUsername}`);
  return updated;
}

export async function deleteClient(clientId: string, userId: string) {
  const client = await prisma.client.findFirst({ where: { id: clientId, deletedAt: null } });
  if (!client) {
    throw new AppError('Клиент не найден', 404);
  }
  if (client.userId !== userId) {
    throw new AppError('Доступ запрещён', 403);
  }

  await prisma.client.update({
    where: { id: clientId },
    data: { deletedAt: new Date(), botEnabled: false },
  });

  logger.info(`Client soft deleted: @${client.igUsername}`);
}

export async function toggleBot(clientId: string, userId: string) {
  const client = await prisma.client.findFirst({ where: { id: clientId, deletedAt: null } });
  if (!client) {
    throw new AppError('Клиент не найден', 404);
  }
  if (client.userId !== userId) {
    throw new AppError('Доступ запрещён', 403);
  }

  const updated = await prisma.client.update({
    where: { id: clientId },
    data: { botEnabled: !client.botEnabled },
  });

  logger.info(`Bot toggled for @${updated.igUsername}: ${updated.botEnabled}`);
  return { botEnabled: updated.botEnabled };
}
