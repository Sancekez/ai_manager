import * as dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3001),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  REDIS_URL: z.string().min(1, 'REDIS_URL is required'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  META_APP_ID: z.string().min(1, 'META_APP_ID is required'),
  META_APP_SECRET: z.string().min(1, 'META_APP_SECRET is required'),
  META_WEBHOOK_VERIFY_TOKEN: z.string().min(1, 'META_WEBHOOK_VERIFY_TOKEN is required'),
  ANTHROPIC_API_KEY: z.string().min(1, 'ANTHROPIC_API_KEY is required'),
  ALLOWED_ORIGINS: z.string().default('http://localhost:5173'),
  ENCRYPTION_KEY: z.string().length(32, 'ENCRYPTION_KEY must be exactly 32 hex characters (16 bytes)'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const formatted = parsed.error.format();
  const messages: string[] = [];

  for (const [key, value] of Object.entries(formatted)) {
    if (key === '_errors') continue;
    const fieldErrors = value as { _errors?: string[] };
    if (fieldErrors._errors && fieldErrors._errors.length > 0) {
      messages.push(`  ${key}: ${fieldErrors._errors.join(', ')}`);
    }
  }

  console.error('Environment validation failed:');
  console.error(messages.join('\n'));
  process.exit(1);
}

export const env = parsed.data;

export type Env = z.infer<typeof envSchema>;
