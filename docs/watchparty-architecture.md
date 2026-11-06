# WatchParty architecture

This repository now includes a production-oriented realtime watch-party scaffold inspired by Rave-style shared playback and Discord-style room UX.

## Services

- `apps/api`: Node.js/Express API with JWT auth, PostgreSQL persistence, MP4 uploads, Socket.io sync, Redis adapter support, WebRTC voice signaling, and Telegram Mini App verification.
- `apps/web`: React/Vite responsive frontend with black glassmorphism UI, room creation/joining, shared playback controls, chat, and voice-channel entry points.
- `database/schema.sql`: PostgreSQL tables for users, rooms, members, owner/admin/member roles, invites, and authoritative playback state.
- `infrastructure/nginx`: WebSocket-safe reverse proxy and SPA nginx configs.
- `docker-compose.watchparty.yml`: Local production-like stack with web, API, PostgreSQL, Redis, and persistent MP4 uploads.

## Realtime sync model

1. The room owner or an admin emits `playback:update` with play/pause, current position, media URL, and provider.
2. The API verifies room permissions, timestamps the update, writes it to PostgreSQL, and broadcasts `playback:sync` to room members.
3. Clients use the authoritative timestamp and position to reconcile drift.
4. Chat messages are broadcast with `chat:message`; voice rooms use Socket.io as WebRTC offer/answer/ICE signaling.

## Deployment

1. Copy `.env.example` to `.env` and replace secrets, TURN credentials, allowed web origins, and Telegram bot token.
2. Run `docker compose -f docker-compose.watchparty.yml --env-file .env up --build`.
3. Put `infrastructure/nginx/watchparty.conf` in front of the stack for TLS termination and WebSocket upgrade headers.
4. Scale API replicas behind Redis-backed Socket.io when traffic grows.

## Telegram bot setup

The API can make `https://t.me/Lpris_bot` respond immediately to `/start` when the production environment provides the bot token.

1. Set `TELEGRAM_BOT_TOKEN` to the token from BotFather for `@Lpris_bot`.
2. Set `TELEGRAM_WEBHOOK_SECRET` to a random secret and expose `TELEGRAM_WEBHOOK_URL` as `https://<domain>/api/telegram/webhook/<same-secret>`.
3. Set `TELEGRAM_WEB_APP_URL` to the deployed frontend URL so `/start` returns a Mini App button.
4. Redeploy the API. On boot it calls Telegram `setWebhook`; for local development set `TELEGRAM_BOT_POLLING=true` instead of using a webhook.

### Local bot runner

If you want the bot to answer `/start` without deploying the full API, create `.env` with `TELEGRAM_BOT_TOKEN=<BotFather token>` and run:

```bash
npm run telegram:bot
```

The runner uses Telegram long polling, removes any existing webhook, and keeps retrying transient Telegram API errors until it can answer messages.
