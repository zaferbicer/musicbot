# Telegram Integration

## Status
MusicBot now includes an optional Telegram long-polling control surface. Discord remains the playback backend, while Telegram can inspect status and control the active Discord player when enabled.

## Scope
- **In scope:** Telegram bot commands, chat/user allowlists, queue inspection, now-playing status, and basic playback controls.
- **Out of scope:** Native Telegram voice playback, advanced inline UI, payment features.

## Architecture
1. **Telegram Adapter Layer**
   - Module: `musicbot/telegram.py`.
   - Uses Telegram Bot API long polling through the existing `aiohttp` session.
   - Converts Telegram commands into internal MusicBot player and playlist actions.

2. **Command-to-Action Bridge**
   - Reuse existing queue/player APIs from `bot.py` and `player.py`.
   - Expose a narrow service interface for:
     - play/search
     - queue list
     - now playing
     - pause/resume/skip/stop
     - volume (optional in phase 1)

3. **Identity & Permissions**
   - Add Telegram user/chat mapping in config.
   - Enforce allowlist and role-based command restrictions similar to Discord permission rules.

4. **Configuration**
   - Add optional Telegram settings in `config/example_options.ini`:
     - enabled flag
     - bot token
     - allowed chat IDs
     - admin user IDs
     - default Discord guild/voice channel IDs
     - poll timeout

## Command Set (MVP)
- `/start` - help
- `/play <query|url>` - queue track/playlist
- `/queue` - show current queue
- `/np` - now playing
- `/skip` - admin skip
- `/pause` and `/resume`
- `/stop` - stop playback and clear queue (admin)
- `/help`

## Delivery Notes

### Implemented
- Config parsing for `[Telegram]` options.
- Startup/shutdown lifecycle hooks.
- `/start`, `/help`, `/np`, `/status`, `/queue`, `/play`, `/pause`, `/resume`, `/skip`, and `/stop`.
- Chat allowlist and optional admin-user gating.
- Retry/backoff for polling failures.

### Remaining hardening
- Add focused unit tests for Telegram command dispatch.
- Add rate-limit middleware per user/chat if the bot is exposed to large groups.
- Add inline keyboard controls for common playback actions.

## Risks & Mitigations
- **Concurrency between Telegram and Discord commands**
  - Mitigation: lock critical queue mutations and centralize command dispatch.
- **Token leakage**
  - Mitigation: env var support + redact in logs.
- **Command abuse in public groups**
  - Mitigation: allowlist + admin-only controls + rate limits.

## Setup
1. Create a Telegram bot with BotFather.
2. Copy `config/example_options.ini` to `config/options.ini` if needed.
3. Set `[Telegram] > Enabled = yes`.
4. Set `[Telegram] > Token`, or export `MUSICBOT_TELEGRAM_TOKEN`.
5. Set `AllowedChatIDs` and, for safer write access, `AdminUserIDs`.
6. If multiple Discord players may be active, set `DefaultGuildID`.
7. If `/play` should auto-join a Discord voice channel, set `DefaultVoiceChannelID`.

## Acceptance Criteria
- Telegram-enabled instance can inspect and control active playback with MVP commands.
- Unauthorized chats/users are blocked with clear responses.
- Bot remains fully functional when Telegram integration is disabled.
- Startup fails fast with actionable config errors when Telegram is enabled but misconfigured.

## Suggested Follow-ups
- Inline keyboard controls for playback actions.
- Rich search result selection via callback buttons.
- Optional webhook mode for large-scale deployments.
