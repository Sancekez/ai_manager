import { prisma } from '../../config/database';
import { AppError } from '../../shared/errors/AppError';
import { logger } from '../../shared/logger';
import { CreateFaqInput, UpdateFaqInput } from './faq.validation';

const FAQ_LIMITS: Record<string, number> = {
  TRIAL: 10,
  STARTER: 50,
  PRO: 200,
};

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

export async function getFaqs(clientId: string, userId: string) {
  await verifyClientOwnership(clientId, userId);

  return prisma.faq.findMany({
    where: { clientId },
    orderBy: { priority: 'asc' },
  });
}

export async function createFaq(clientId: string, userId: string, input: CreateFaqInput) {
  const client = await verifyClientOwnership(clientId, userId);

  const faqCount = await prisma.faq.count({ where: { clientId } });
  const limit = FAQ_LIMITS[client.plan] || 10;

  if (faqCount >= limit) {
    throw new AppError(`Достигнут лимит FAQ для тарифа ${client.plan}: ${limit}`, 400);
  }

  const faq = await prisma.faq.create({
    data: {
      clientId,
      question: input.question,
      answer: input.answer,
      priority: input.priority,
    },
  });

  logger.info(`FAQ created for client ${clientId}: "${input.question}"`);
  return faq;
}

export async function updateFaq(clientId: string, faqId: string, userId: string, input: UpdateFaqInput) {
  await verifyClientOwnership(clientId, userId);

  const faq = await prisma.faq.findFirst({ where: { id: faqId, clientId } });
  if (!faq) {
    throw new AppError('FAQ не найдена', 404);
  }

  return prisma.faq.update({
    where: { id: faqId },
    data: input,
  });
}

export async function deleteFaq(clientId: string, faqId: string, userId: string) {
  await verifyClientOwnership(clientId, userId);

  const faq = await prisma.faq.findFirst({ where: { id: faqId, clientId } });
  if (!faq) {
    throw new AppError('FAQ не найдена', 404);
  }

  await prisma.faq.delete({ where: { id: faqId } });
  logger.info(`FAQ deleted for client ${clientId}: ${faqId}`);
}

export async function toggleFaq(clientId: string, faqId: string, userId: string) {
  await verifyClientOwnership(clientId, userId);

  const faq = await prisma.faq.findFirst({ where: { id: faqId, clientId } });
  if (!faq) {
    throw new AppError('FAQ не найдена', 404);
  }

  const updated = await prisma.faq.update({
    where: { id: faqId },
    data: { isActive: !faq.isActive },
  });

  return { isActive: updated.isActive };
}
