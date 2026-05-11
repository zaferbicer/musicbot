# Telegram Integration Plan

## Goal
Add a Telegram control surface for the existing MusicBot so users can search, queue, skip, and inspect playback from Telegram while Discord remains the playback backend.

## Scope
- **In scope:** Telegram bot commands, auth mapping, queue/playback control endpoints, operational setup.
- **Out of scope (phase 1):** Native Telegram voice playback, advanced inline UI, payment features.

## Architecture (Phase 1)
1. **Telegram Adapter Layer**
   - New module: `musicbot/telegram_adapter.py`.
   - Runs an async Telegram client (e.g., `python-telegram-bot` v20+ or `aiogram`) in the bot process.
   - Converts Telegram commands into internal MusicBot actions.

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
     - rate-limit values

## Command Set (MVP)
- `/start` - help + status
- `/play <query|url>` - queue track/playlist
- `/queue` - show current queue
- `/np` - now playing
- `/skip` - vote/admin skip
- `/pause` and `/resume`
- `/stop` - stop playback and clear queue (admin)
- `/help`

## Delivery Plan

### Milestone 1 - Foundations
- Add Telegram dependency and config parsing.
- Implement adapter bootstrap and lifecycle hooks in startup/shutdown.
- Add logging namespace and structured command tracing.

### Milestone 2 - Read-Only Commands
- Implement `/start`, `/help`, `/np`, `/queue`.
- Permission checks + chat allowlist enforcement.
- Add unit tests for parsing and auth gate behavior.

### Milestone 3 - Playback Control
- Implement `/play`, `/skip`, `/pause`, `/resume`, `/stop`.
- Add cooldown/rate-limit middleware per user/chat.
- Add robust user-facing error messages for unavailable voice sessions.

### Milestone 4 - Hardening & Docs
- Retry/backoff for Telegram API failures.
- Graceful degradation when Telegram is disconnected.
- Documentation updates (setup, security guidance, command reference).

## Risks & Mitigations
- **Concurrency between Telegram and Discord commands**
  - Mitigation: lock critical queue mutations and centralize command dispatch.
- **Token leakage**
  - Mitigation: env var support + redact in logs.
- **Command abuse in public groups**
  - Mitigation: allowlist + admin-only controls + rate limits.

## Acceptance Criteria
- Telegram-enabled instance can control active playback end-to-end with MVP commands.
- Unauthorized chats/users are blocked with clear responses.
- Bot remains fully functional when Telegram integration is disabled.
- Startup fails fast with actionable config errors when Telegram is enabled but misconfigured.

## Suggested Follow-ups
- Inline keyboard controls for playback actions.
- Rich search result selection via callback buttons.
- Optional webhook mode for large-scale deployments.
