import crypto from 'node:crypto';
import { env } from '../config/env.js';

export function verifyTelegramInitData(initData: string) {
  if (!env.TELEGRAM_BOT_TOKEN) return false;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  params.delete('hash');
  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(env.TELEGRAM_BOT_TOKEN).digest();
  const digest = crypto.createHmac('sha256', secret).update(dataCheckString).digest('hex');
  return digest === hash;
}
