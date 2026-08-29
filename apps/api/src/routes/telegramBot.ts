import { Router } from 'express';
import { env } from '../config/env.js';
import { handleTelegramUpdate, type TelegramUpdate } from '../services/telegramBot.js';

const router = Router();

router.get('/status', (_req, res) => {
  res.json({
    enabled: Boolean(env.TELEGRAM_BOT_TOKEN),
    webhookConfigured: Boolean(env.TELEGRAM_WEBHOOK_URL),
    pollingEnabled: env.TELEGRAM_BOT_POLLING,
    miniAppUrlConfigured: Boolean(env.TELEGRAM_WEB_APP_URL)
  });
});

router.post('/webhook/:secret', async (req, res, next) => {
  try {
    const secretHeader = req.headers['x-telegram-bot-api-secret-token'];
    const secretParam = req.params.secret;
    if (secretParam !== env.TELEGRAM_WEBHOOK_SECRET || secretHeader !== env.TELEGRAM_WEBHOOK_SECRET) {
      return res.status(401).json({ error: 'Invalid Telegram webhook secret' });
    }

    const result = await handleTelegramUpdate(req.body as TelegramUpdate);
    res.json({ ok: true, result });
  } catch (error) {
    next(error);
  }
});

export default router;
