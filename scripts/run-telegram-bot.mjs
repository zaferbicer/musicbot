#!/usr/bin/env node
import fs from 'node:fs';
import process from 'node:process';

function loadDotEnv(path = '.env') {
  if (!fs.existsSync(path)) return;
  for (const line of fs.readFileSync(path, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const [key, ...valueParts] = trimmed.split('=');
    if (!process.env[key]) process.env[key] = valueParts.join('=').replace(/^['"]|['"]$/g, '');
  }
}

loadDotEnv();

const token = process.env.TELEGRAM_BOT_TOKEN;
const webAppUrl = process.env.TELEGRAM_WEB_APP_URL;
const startMessage = process.env.TELEGRAM_START_MESSAGE ?? 'Merhaba {name}! Bot aktif. WatchParty odası oluşturmak veya katılmak için aşağıdaki butonu kullanabilirsin.';
const checkOnly = process.argv.includes('--check');

if (!token) {
  console.error('TELEGRAM_BOT_TOKEN eksik. @Lpris_bot çalıştırmak için BotFather tokenını .env içine TELEGRAM_BOT_TOKEN=... olarak yaz.');
  process.exit(1);
}

async function api(method, payload = {}) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const body = await response.json().catch(async () => ({ ok: false, description: await response.text() }));
  if (!response.ok || !body.ok) throw new Error(`${method} failed: ${response.status} ${body.description ?? JSON.stringify(body)}`);
  return body.result;
}

function replyMarkup() {
  if (!webAppUrl) return undefined;
  return { inline_keyboard: [[{ text: 'WatchParty uygulamasını aç', web_app: { url: webAppUrl } }]] };
}

async function sendMessage(chatId, text) {
  await api('sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    reply_markup: replyMarkup()
  });
}

async function handle(update) {
  const message = update.message;
  if (!message?.chat?.id) return;
  const text = message.text?.trim() ?? '';
  const name = message.from?.first_name ?? message.from?.username ?? 'dostum';

  if (text.startsWith('/start')) {
    await sendMessage(message.chat.id, startMessage.replace('{name}', name));
    console.log(`Replied to /start in chat ${message.chat.id}`);
    return;
  }

  if (text.startsWith('/help')) {
    await sendMessage(message.chat.id, 'Komutlar:\n/start - Botu başlatır ve WatchParty bağlantısını gönderir.\n/help - Yardım mesajını gösterir.');
    console.log(`Replied to /help in chat ${message.chat.id}`);
    return;
  }

  await sendMessage(message.chat.id, 'Hazırım. WatchParty odası açmak için /start yazman yeterli.');
  console.log(`Replied to message in chat ${message.chat.id}`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function retryUntilOk(label, task) {
  while (true) {
    try {
      return await task();
    } catch (error) {
      if (checkOnly) throw error;
      console.error(`${label}: ${error.message}. 3 saniye sonra tekrar denenecek.`);
      await sleep(3000);
    }
  }
}

async function main() {
  const me = await retryUntilOk('Telegram bağlantısı kurulamadı', () => api('getMe'));
  console.log(`Telegram bot connected: @${me.username} (${me.id})`);
  if (checkOnly) return;

  await retryUntilOk('Webhook temizlenemedi', () => api('deleteWebhook', { drop_pending_updates: false }));
  console.log('Polling started. Telegramda /start yazınca bot cevap verecek. Durdurmak için Ctrl+C.');

  let offset = 0;
  while (true) {
    try {
      const updates = await api('getUpdates', { offset, timeout: 25, allowed_updates: ['message'] });
      for (const update of updates) {
        offset = update.update_id + 1;
        await handle(update);
      }
    } catch (error) {
      console.error(`${error.message}. 3 saniye sonra tekrar denenecek.`);
      await sleep(3000);
    }
  }
}

main().catch((error) => {
  console.error(`Bot başlatılamadı: ${error.message}`);
  process.exit(1);
});
