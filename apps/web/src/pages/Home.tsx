import { Copy, Lock, Plus, Radio, Users } from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import { Socket } from 'socket.io-client';
import { createRoom, joinRoom, login, Room, SessionUser, uploadMp4 } from '../lib/api';
import { connectSocket } from '../lib/socket';
import { bootTelegramMiniApp } from '../lib/telegram';
import { Chat, ChatMessage } from '../components/Chat';
import { Player } from '../components/Player';
import { VoicePanel } from '../components/VoicePanel';

export function Home() {
  const [token, setToken] = useState(localStorage.getItem('watchparty_token') ?? '');
  const [user, setUser] = useState<SessionUser | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [form, setForm] = useState({ username: 'guest', name: 'Friday Night Room', visibility: 'public', mediaUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', mediaProvider: 'youtube', invite: '' });

  useEffect(() => { bootTelegramMiniApp(); }, []);
  useEffect(() => {
    if (!token) return;
    const nextSocket = connectSocket(token);
    nextSocket.on('chat:message', (message) => setMessages((existing) => [...existing, message]));
    nextSocket.on('playback:sync', (state) => console.info('sync playback', state));
    setSocket(nextSocket);
    return () => { nextSocket.disconnect(); };
  }, [token]);

  const canStart = useMemo(() => token && socket, [token, socket]);

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    const session = await login(form.username);
    localStorage.setItem('watchparty_token', session.token);
    setToken(session.token);
    setUser(session.user);
  }

  async function handleCreateRoom(event: FormEvent) {
    event.preventDefault();
    const response = await createRoom(token, form);
    setRoom(response.room);
    socket?.emit('room:join', { roomIdOrInvite: response.room.id });
  }

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !token) return;
    const uploaded = await uploadMp4(token, file);
    setForm({ ...form, mediaProvider: uploaded.mediaProvider, mediaUrl: uploaded.mediaUrl });
  }

  async function handleJoinRoom(event: FormEvent) {
    event.preventDefault();
    const response = await joinRoom(token, form.invite);
    setRoom(response.room);
    socket?.emit('room:join', { roomIdOrInvite: form.invite });
  }

  return (
    <main className="app-shell">
      <nav className="topbar glass-panel">
        <div className="brand"><Radio /> WatchParty</div>
        <span>Discord-grade rooms · Rave-style sync · Telegram ready</span>
      </nav>

      <section className="hero glass-panel">
        <div>
          <p className="eyebrow">Realtime watch parties</p>
          <h1>Stream YouTube or MP4 together with chat, voice, invites, and owner controls.</h1>
          <p className="subcopy">A production-ready starter architecture with JWT auth, Socket.io synchronization, WebRTC signaling, PostgreSQL persistence, Redis scaling, Docker, and nginx.</p>
        </div>
        <form onSubmit={handleLogin} className="login-card">
          <label>Display name</label>
          <input value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} />
          <button><Users size={16} /> {token ? `Signed in${user ? ` as ${user.username}` : ''}` : 'Enter app'}</button>
        </form>
      </section>

      <section className="room-grid">
        <form onSubmit={handleCreateRoom} className="composer glass-panel">
          <h2><Plus /> Create room</h2>
          <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Room name" />
          <input value={form.mediaUrl} onChange={(event) => setForm({ ...form, mediaUrl: event.target.value, mediaProvider: event.target.value.includes('youtube') || event.target.value.includes('youtu.be') ? 'youtube' : 'mp4' })} placeholder="YouTube or MP4 URL" />
          <label className="upload-drop">Upload MP4<input type="file" accept="video/mp4" onChange={handleUpload} /></label>
          <div className="segmented">
            <button type="button" className={form.visibility === 'public' ? 'active' : ''} onClick={() => setForm({ ...form, visibility: 'public' })}>Public</button>
            <button type="button" className={form.visibility === 'private' ? 'active' : ''} onClick={() => setForm({ ...form, visibility: 'private' })}><Lock size={14} /> Private</button>
          </div>
          <button disabled={!canStart}>Create synced room</button>
        </form>

        <form onSubmit={handleJoinRoom} className="composer glass-panel">
          <h2><Copy /> Join by invite</h2>
          <input value={form.invite} onChange={(event) => setForm({ ...form, invite: event.target.value })} placeholder="Room ID or invite code" />
          <button disabled={!canStart}>Join room</button>
          {room && <p className="invite">Invite code: <b>{room.invite_code}</b></p>}
        </form>
      </section>

      {room && (
        <section className="watch-layout">
          <div className="watch-main">
            <Player room={room} onPlayback={(state) => socket?.emit('playback:update', state)} />
            <VoicePanel onJoin={() => socket?.emit('voice:join', { roomId: room.id })} />
          </div>
          <Chat messages={messages} onSend={(message) => socket?.emit('chat:send', { roomId: room.id, message })} />
        </section>
      )}
    </main>
  );
}
