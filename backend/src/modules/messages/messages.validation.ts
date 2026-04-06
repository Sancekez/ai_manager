import { z } from 'zod';

export const getConversationsSchema = z.object({
  status: z.enum(['open', 'resolved', 'handed_off']).optional(),
  hours: z.enum(['off_hours', 'all']).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const getMessagesSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const updateConversationSchema = z.object({
  status: z.enum(['open', 'resolved']),
});

export type GetConversationsInput = z.infer<typeof getConversationsSchema>;
export type GetMessagesInput = z.infer<typeof getMessagesSchema>;
export type UpdateConversationInput = z.infer<typeof updateConversationSchema>;
