import asyncio
import html
import logging
from typing import TYPE_CHECKING, Any, Dict, List, Optional, Tuple

import aiohttp
import discord

from . import exceptions
from .utils import format_song_duration

if TYPE_CHECKING:
    from .bot import MusicBot
    from .player import MusicPlayer

log = logging.getLogger(__name__)


class TelegramBotAdapter:
    """
    Minimal Telegram long-polling adapter for MusicBot.

    The adapter intentionally uses the existing aiohttp session instead of adding a
    Telegram framework dependency. Telegram remains optional and is only started
    when [Telegram] Enabled is set.
    """

    def __init__(self, bot: "MusicBot") -> None:
        self.bot = bot
        self._task: Optional[asyncio.Task[Any]] = None
        self._offset: int = 0
        self._stopping: bool = False

    @property
    def enabled(self) -> bool:
        return bool(self.bot.config.telegram_enabled)

    async def start(self) -> None:
        """Start the polling task if Telegram integration is enabled."""
        if not self.enabled:
            return

        if self._task and not self._task.done():
            return

        self._stopping = False
        self._task = asyncio.create_task(self._poll(), name="MB_TelegramPoll")
        log.info("Telegram control adapter started.")

    async def stop(self) -> None:
        """Stop the polling task and wait briefly for it to exit."""
        self._stopping = True
        if not self._task:
            return

        self._task.cancel()
        try:
            await self._task
        except asyncio.CancelledError:
            pass
        finally:
            self._task = None
            log.info("Telegram control adapter stopped.")

    async def _poll(self) -> None:
        while not self._stopping:
            try:
                updates = await self._api_call(
                    "getUpdates",
                    {
                        "offset": self._offset,
                        "timeout": self.bot.config.telegram_poll_timeout,
                        "allowed_updates": ["message"],
                    },
                    timeout=self.bot.config.telegram_poll_timeout + 10,
                )
                for update in updates if isinstance(updates, list) else []:
                    update_id = int(update.get("update_id", 0))
                    self._offset = max(self._offset, update_id + 1)
                    await self._handle_update(update)

            except asyncio.CancelledError:
                raise
            except Exception as exc:  # pylint: disable=broad-exception-caught
                log.warning("Telegram polling failed: %s", exc)
                await asyncio.sleep(5)

    async def _api_call(
        self, method: str, payload: Dict[str, Any], *, timeout: int = 30
    ) -> Any:
        session = self.bot.session
        if not session:
            raise RuntimeError("MusicBot aiohttp session is not ready.")

        token = self.bot.config.telegram_token
        url = f"https://api.telegram.org/bot{token}/{method}"
        async with session.post(url, json=payload, timeout=timeout) as response:
            data = await response.json(content_type=None)
            if not data.get("ok"):
                description = data.get("description", "unknown Telegram API error")
                raise RuntimeError(description)
            return data.get("result")

    async def _send_message(self, chat_id: int, text: str) -> None:
        await self._api_call(
            "sendMessage",
            {
                "chat_id": chat_id,
                "text": text[:4096],
                "parse_mode": "HTML",
                "disable_web_page_preview": True,
            },
        )

    async def _handle_update(self, update: Dict[str, Any]) -> None:
        message = update.get("message") or {}
        text = str(message.get("text") or "").strip()
        chat = message.get("chat") or {}
        sender = message.get("from") or {}
        chat_id = int(chat.get("id", 0) or 0)
        user_id = int(sender.get("id", 0) or 0)

        if not text.startswith("/") or not chat_id:
            return

        command, argument = self._split_command(text)
        if not self._is_allowed_chat(chat_id):
            log.warning("Ignoring Telegram command from unauthorized chat %s", chat_id)
            await self._send_message(
                chat_id, "Bu Telegram sohbeti MusicBot için yetkili değil."
            )
            return

        try:
            if command in {"/start", "/help"}:
                response = self._help_text()
            elif command in {"/status", "/np", "/nowplaying"}:
                response = self._now_playing()
            elif command == "/queue":
                response = self._queue_text()
            elif command == "/play":
                self._require_admin(user_id)
                response = await self._play(argument)
            elif command == "/pause":
                self._require_admin(user_id)
                response = self._pause()
            elif command == "/resume":
                self._require_admin(user_id)
                response = self._resume()
            elif command == "/skip":
                self._require_admin(user_id)
                response = self._skip()
            elif command == "/stop":
                self._require_admin(user_id)
                response = self._stop()
            else:
                response = "Bilinmeyen komut. /help yazın."

        except exceptions.CommandError as exc:
            response = str(exc)
        except PermissionError as exc:
            response = str(exc)
        except Exception as exc:  # pylint: disable=broad-exception-caught
            log.exception("Telegram command failed: %s", command)
            response = f"Komut çalıştırılamadı: {html.escape(str(exc))}"

        await self._send_message(chat_id, response)

    def _split_command(self, text: str) -> Tuple[str, str]:
        command, _, argument = text.partition(" ")
        command = command.split("@", maxsplit=1)[0].lower()
        return command, argument.strip()

    def _is_allowed_chat(self, chat_id: int) -> bool:
        allowed_chats = self.bot.config.telegram_allowed_chat_ids
        return not allowed_chats or chat_id in allowed_chats

    def _require_admin(self, user_id: int) -> None:
        admin_ids = self.bot.config.telegram_admin_user_ids
        if admin_ids and user_id not in admin_ids:
            raise PermissionError(
                "Bu Telegram kullanıcısının bu komut için yetkisi yok."
            )

    def _help_text(self) -> str:
        return (
            "<b>MusicBot Telegram Komutları</b>\n"
            "/np veya /status - çalan parçayı gösterir\n"
            "/queue - sırayı gösterir\n"
            "/play &lt;url veya arama&gt; - parçayı sıraya ekler\n"
            "/pause - oynatmayı duraklatır\n"
            "/resume - oynatmayı sürdürür\n"
            "/skip - mevcut parçayı atlar\n"
            "/stop - oynatmayı durdurur ve sırayı temizler"
        )

    def _select_player(self) -> "MusicPlayer":
        guild_id = self.bot.config.telegram_default_guild_id
        if guild_id:
            guild = self.bot.get_guild(guild_id)
            if not guild:
                raise exceptions.CommandError(
                    "Telegram için ayarlı Discord sunucusu bulunamadı."
                )
            player = self.bot.get_player_in(guild)
            if not player:
                raise exceptions.CommandError(
                    "Bu Discord sunucusunda aktif oynatıcı yok."
                )
            return player

        players = list(self.bot.players.values())
        if not players:
            raise exceptions.CommandError("Aktif MusicBot oynatıcısı yok.")
        if len(players) > 1:
            raise exceptions.CommandError(
                "Birden fazla aktif oynatıcı var; TelegramDefaultGuildID ayarlayın."
            )
        return players[0]

    async def _select_or_create_player(self) -> "MusicPlayer":
        try:
            return self._select_player()
        except exceptions.CommandError:
            voice_channel_id = self.bot.config.telegram_default_voice_channel_id
            if not voice_channel_id:
                raise

            channel = self.bot.get_channel(voice_channel_id)
            if not isinstance(channel, (discord.VoiceChannel, discord.StageChannel)):
                raise exceptions.CommandError(
                    "TelegramDefaultVoiceChannelID geçerli bir ses kanalı değil."
                )
            return await self.bot.get_player(channel, create=True)

    def _now_playing(self) -> str:
        player = self._select_player()
        entry = player.current_entry
        if not entry:
            return "Şu anda çalan parça yok."

        progress = format_song_duration(player.progress)
        duration = format_song_duration(entry.duration_td)
        state = "duraklatıldı" if player.is_paused else "çalıyor"
        return (
            f"<b>Şimdi {state}:</b> {html.escape(entry.title)}\n{progress} / {duration}"
        )

    def _queue_text(self) -> str:
        player = self._select_player()
        entries = list(player.playlist.entries)
        if not entries:
            return "Sırada parça yok."

        lines = ["<b>Sıra</b>"]
        for index, entry in enumerate(entries[:10], start=1):
            lines.append(f"{index}. {html.escape(entry.title)}")
        if len(entries) > 10:
            lines.append(f"… ve {len(entries) - 10} parça daha")
        return "\n".join(lines)

    async def _play(self, query: str) -> str:
        if not query:
            raise exceptions.CommandError("Kullanım: /play <url veya arama>")

        player = await self._select_or_create_player()
        info = await self.bot.downloader.extract_info(
            query, download=False, process=True
        )
        if not info:
            raise exceptions.CommandError("Bu parça için bilgi alınamadı.")

        if info.has_entries:
            entries, position = await player.playlist.import_from_info(info)
            if not entries:
                raise exceptions.CommandError(
                    "Çalma listesinden sıraya parça eklenemedi."
                )
            title = f"{len(entries)} parça"
        else:
            entry, position = await player.playlist.add_entry_from_info(info)
            title = entry.title

        if position == 1 and player.is_stopped:
            player.play()
            position_text = "sıradaki"
        else:
            position_text = str(position)

        return f"Sıraya eklendi: <b>{html.escape(title)}</b> (konum: {position_text})"

    def _pause(self) -> str:
        player = self._select_player()
        if player.is_paused:
            return "Oynatma zaten duraklatılmış."
        player.pause()
        return "Oynatma duraklatıldı."

    def _resume(self) -> str:
        player = self._select_player()
        if not player.is_paused:
            return "Oynatma zaten devam ediyor."
        player.resume()
        return "Oynatma devam ediyor."

    def _skip(self) -> str:
        player = self._select_player()
        if player.is_stopped or not player.current_entry:
            return "Atlanacak parça yok."
        player.skip()
        return "Parça atlandı."

    def _stop(self) -> str:
        player = self._select_player()
        player.stop()
        player.playlist.clear()
        return "Oynatma durduruldu ve sıra temizlendi."
