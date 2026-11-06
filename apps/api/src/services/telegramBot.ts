import { env } from '../config/env.js';

interface TelegramChat {
  id: number;
  type: string;
}

interface TelegramUser {
  id: number;
  first_name?: string;
  username?: string;
}

interface TelegramMessage {
  message_id: number;
  text?: string;
  chat: TelegramChat;
  from?: TelegramUser;
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
}

let pollingOffset = 0;
let pollingStarted = false;

function telegramEnabled() {
  return Boolean(env.TELEGRAM_BOT_TOKEN);
}

async function telegramApi<T>(method: string, payload: Record<string, unknown>): Promise<T | null> {
  if (!telegramEnabled()) return null;

  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Telegram ${method} failed: ${response.status} ${body}`);
  }

  return (await response.json()) as T;
}

function miniAppKeyboard() {
  if (!env.TELEGRAM_WEB_APP_URL) return undefined;
  return {
    inline_keyboard: [
      [
        {
          text: 'WatchParty uygulamasını aç',
          web_app: { url: env.TELEGRAM_WEB_APP_URL }
        }
      ]
    ]
  };
}

export async function sendTelegramMessage(chatId: number, text: string) {
  return telegramApi('sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    reply_markup: miniAppKeyboard()
  });
}

export async function handleTelegramUpdate(update: TelegramUpdate) {
  const message = update.message;
  if (!message?.chat?.id) return { handled: false };

  const text = message.text?.trim() ?? '';
  const firstName = message.from?.first_name ?? message.from?.username ?? 'dostum';

  if (text.startsWith('/start')) {
    await sendTelegramMessage(
      message.chat.id,
      env.TELEGRAM_START_MESSAGE.replace('{name}', firstName)
    );
    return { handled: true, command: 'start' };
  }

  if (text.startsWith('/help')) {
    await sendTelegramMessage(
      message.chat.id,
      'Komutlar:\n/start - Botu başlatır ve WatchParty bağlantısını gönderir.\n/help - Yardım mesajını gösterir.'
    );
    return { handled: true, command: 'help' };
  }

  await sendTelegramMessage(
    message.chat.id,
    'Hazırım. WatchParty odası açmak için /start yazman yeterli.'
  );
  return { handled: true, command: 'fallback' };
}

export async function configureTelegramWebhook() {
  if (!telegramEnabled() || !env.TELEGRAM_WEBHOOK_URL || env.TELEGRAM_BOT_POLLING) return;

  await telegramApi('setWebhook', {
    url: env.TELEGRAM_WEBHOOK_URL,
    secret_token: env.TELEGRAM_WEBHOOK_SECRET,
    allowed_updates: ['message']
  });
}

async function deleteTelegramWebhook() {
  await telegramApi('deleteWebhook', { drop_pending_updates: false });
}

async function pollTelegramOnce() {
  const response = await telegramApi<{ ok: boolean; result: TelegramUpdate[] }>('getUpdates', {
    offset: pollingOffset,
    timeout: 25,
    allowed_updates: ['message']
  });

  for (const update of response?.result ?? []) {
    pollingOffset = update.update_id + 1;
    await handleTelegramUpdate(update);
  }
}

export function startTelegramPolling() {
  if (!telegramEnabled() || !env.TELEGRAM_BOT_POLLING || pollingStarted) return;
  pollingStarted = true;

  const loop = async () => {
    try {
      await pollTelegramOnce();
    } catch (error) {
      console.error((error as Error).message);
    } finally {
      setTimeout(loop, 1000);
    }
  };

  void deleteTelegramWebhook().catch((error) => console.error((error as Error).message));
  void loop();
}
