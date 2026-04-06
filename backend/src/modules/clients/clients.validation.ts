import { z } from 'zod';

export const createClientSchema = z.object({
  igAccountId: z.string().min(1, 'Instagram Account ID обязателен'),
  igUsername: z.string().min(1, 'Instagram username обязателен'),
  igAccessToken: z.string().min(1, 'Instagram Access Token обязателен'),
  shopName: z.string().min(1, 'Название магазина обязательно'),
  shopDescription: z.string().optional(),
  shopContacts: z.string().optional(),
});

export const updateClientSchema = z.object({
  botEnabled: z.boolean().optional(),
  botName: z.string().min(1).optional(),
  offHoursOnly: z.boolean().optional(),
  workdayStart: z.number().int().min(0).max(23).optional(),
  workdayEnd: z.number().int().min(0).max(23).optional(),
  shopName: z.string().min(1).optional(),
  shopDescription: z.string().optional(),
  shopContacts: z.string().optional(),
  plan: z.enum(['TRIAL', 'STARTER', 'PRO']).optional(),
  igAccessToken: z.string().min(1).optional(),
});

export type CreateClientInput = z.infer<typeof createClientSchema>;
export type UpdateClientInput = z.infer<typeof updateClientSchema>;
