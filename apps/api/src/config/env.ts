import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(8080),
  API_BASE_URL: z.string().url().default('http://localhost:8080'),
  WEB_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().default('postgres://watchparty:watchparty@localhost:5432/watchparty'),
  REDIS_URL: z.string().optional(),
  JWT_SECRET: z.string().min(32).default('change-me-in-production-please-32chars'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  UPLOAD_DIR: z.string().default('uploads'),
  MAX_UPLOAD_MB: z.coerce.number().default(1024),
  PUBLIC_MEDIA_URL: z.string().default('/media'),
  YOUTUBE_EMBED_ORIGIN: z.string().default('https://www.youtube.com'),
  TURN_URLS: z.string().optional(),
  TURN_USERNAME: z.string().optional(),
  TURN_CREDENTIAL: z.string().optional(),
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_WEBHOOK_SECRET: z.string().default('change-me-telegram-webhook-secret'),
  TELEGRAM_WEBHOOK_URL: z.string().url().optional(),
  TELEGRAM_BOT_POLLING: z.enum(['true', 'false']).default('false').transform((value: string) => value === 'true'),
  TELEGRAM_WEB_APP_URL: z.string().url().optional(),
  TELEGRAM_START_MESSAGE: z.string().default('Merhaba {name}! Bot aktif. WatchParty odası oluşturmak veya katılmak için aşağıdaki butonu kullanabilirsin.')
});

export const env = envSchema.parse(process.env);
export const corsOrigins = env.WEB_ORIGIN.split(',').map((origin) => origin.trim());
