import { prisma } from '../../config/database';
import { AppError } from '../../shared/errors/AppError';
import { ConversationStatus, Prisma } from '../../../generated/prisma/client';
import { GetConversationsInput, GetMessagesInput } from './messages.validation';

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

export async function getConversations(
  clientId: string,
  userId: string,
  input: GetConversationsInput,
) {
  await verifyClientOwnership(clientId, userId);

  const where: Prisma.ConversationWhereInput = { clientId };

  if (input.status) {
    const statusMap: Record<string, ConversationStatus> = {
      open: 'OPEN',
      resolved: 'RESOLVED',
      handed_off: 'HANDED_OFF',
    };
    where.status = statusMap[input.status];
  }

  if (input.hours === 'off_hours') {
    where.messages = {
      some: { isOffHours: true },
    };
  }

  const skip = (input.page - 1) * input.limit;

  const [conversations, total] = await Promise.all([
    prisma.conversation.findMany({
      where,
      include: {
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            content: true,
            role: true,
            createdAt: true,
          },
        },
        _count: {
          select: { messages: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
      skip,
      take: input.limit,
    }),
    prisma.conversation.count({ where }),
  ]);

  const data = conversations.map((c) => ({
    id: c.id,
    igUserId: c.igUserId,
    status: c.status,
    handedOff: c.handedOff,
    messageCount: c._count.messages,
    lastMessage: c.messages[0] || null,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  }));

  return {
    data,
    pagination: {
      page: input.page,
      limit: input.limit,
      total,
      totalPages: Math.ceil(total / input.limit),
    },
  };
}

export async function getMessages(
  clientId: string,
  conversationId: string,
  userId: string,
  input: GetMessagesInput,
) {
  await verifyClientOwnership(clientId, userId);

  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, clientId },
  });
  if (!conversation) {
    throw new AppError('Диалог не найден', 404);
  }

  const skip = (input.page - 1) * input.limit;

  const [messages, total] = await Promise.all([
    prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
      skip,
      take: input.limit,
    }),
    prisma.message.count({ where: { conversationId } }),
  ]);

  return {
    data: messages,
    conversation: {
      id: conversation.id,
      igUserId: conversation.igUserId,
      status: conversation.status,
      handedOff: conversation.handedOff,
    },
    pagination: {
      page: input.page,
      limit: input.limit,
      total,
      totalPages: Math.ceil(total / input.limit),
    },
  };
}

export async function updateConversation(
  clientId: string,
  conversationId: string,
  userId: string,
  status: string,
) {
  await verifyClientOwnership(clientId, userId);

  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, clientId },
  });
  if (!conversation) {
    throw new AppError('Диалог не найден', 404);
  }

  const statusMap: Record<string, ConversationStatus> = {
    open: 'OPEN',
    resolved: 'RESOLVED',
  };

  const updated = await prisma.conversation.update({
    where: { id: conversationId },
    data: {
      status: statusMap[status] || 'OPEN',
      handedOff: false,
    },
  });

  return updated;
}
