import { z } from 'zod';

export const createFaqSchema = z.object({
  question: z.string().min(1, 'Вопрос обязателен'),
  answer: z.string().min(1, 'Ответ обязателен'),
  priority: z.number().int().min(0).default(0),
});

export const updateFaqSchema = z.object({
  question: z.string().min(1).optional(),
  answer: z.string().min(1).optional(),
  priority: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

export type CreateFaqInput = z.infer<typeof createFaqSchema>;
export type UpdateFaqInput = z.infer<typeof updateFaqSchema>;
