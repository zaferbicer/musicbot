import fs from 'node:fs';
import http from 'node:http';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { Server } from 'socket.io';
import { corsOrigins, env } from './config/env.js';
import authRoutes from './routes/auth.js';
import roomRoutes from './routes/rooms.js';
import telegramBotRoutes from './routes/telegramBot.js';
import uploadRoutes from './routes/uploads.js';
import { configureTelegramWebhook, startTelegramPolling } from './services/telegramBot.js';
import { configureSocket } from './sockets/watchPartySocket.js';

fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });

const app = express();
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: corsOrigins, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(env.PUBLIC_MEDIA_URL, express.static(env.UPLOAD_DIR));

app.get('/health', (_req, res) => res.json({ ok: true, service: 'watchparty-api' }));
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/telegram', telegramBotRoutes);
app.get('/api/rtc/ice', (_req, res) => {
  res.json({
    iceServers: env.TURN_URLS
      ? [{ urls: env.TURN_URLS.split(','), username: env.TURN_USERNAME, credential: env.TURN_CREDENTIAL }]
      : [{ urls: ['stun:stun.l.google.com:19302'] }]
  });
});
app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  res.status(400).json({ error: error.message });
});

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: corsOrigins, credentials: true } });
await configureSocket(io);
try {
  await configureTelegramWebhook();
  startTelegramPolling();
} catch (error) {
  console.error(`Telegram bot setup failed: ${(error as Error).message}`);
}

server.listen(env.PORT, () => {
  console.log(`WatchParty API listening on :${env.PORT}`);
});
