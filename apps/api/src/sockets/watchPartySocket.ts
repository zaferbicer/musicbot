import crypto from 'node:crypto';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import type { Server, Socket } from 'socket.io';
import { env } from '../config/env.js';
import { assertCanControl, getPlayback, joinRoom, upsertPlayback } from '../services/roomService.js';
import type { JwtUser, PlaybackState, VoiceSignalPayload } from '../types/domain.js';
import { verifyToken } from '../utils/auth.js';

type AuthedSocket = Socket & { user?: JwtUser };

export async function configureSocket(io: Server) {
  if (env.REDIS_URL) {
    const pubClient = createClient({ url: env.REDIS_URL });
    const subClient = pubClient.duplicate();
    await Promise.all([pubClient.connect(), subClient.connect()]);
    io.adapter(createAdapter(pubClient, subClient));
  }

  io.use((socket: AuthedSocket, next) => {
    const rawToken = socket.handshake.auth?.token ?? socket.handshake.headers.authorization?.replace('Bearer ', '');
    if (!rawToken) return next(new Error('Authentication required'));
    try {
      socket.user = verifyToken(rawToken);
      return next();
    } catch {
      return next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket: AuthedSocket) => {
    socket.on('room:join', async ({ roomIdOrInvite }, ack) => {
      try {
        const room = await joinRoom(roomIdOrInvite, socket.user!.id);
        if (!room) return ack?.({ ok: false, error: 'Room not found' });
        await socket.join(room.id);
        socket.to(room.id).emit('presence:joined', { user: socket.user });
        ack?.({ ok: true, room, playback: await getPlayback(room.id) });
      } catch (error) {
        ack?.({ ok: false, error: (error as Error).message });
      }
    });

    socket.on('playback:update', async (state: PlaybackState, ack) => {
      try {
        await assertCanControl(state.roomId, socket.user!.id);
        const authoritativeState = { ...state, updatedAt: Date.now(), updatedBy: socket.user!.id };
        await upsertPlayback(authoritativeState);
        socket.to(state.roomId).emit('playback:sync', authoritativeState);
        ack?.({ ok: true, playback: authoritativeState });
      } catch (error) {
        ack?.({ ok: false, error: (error as Error).message });
      }
    });

    socket.on('chat:send', ({ roomId, message }, ack) => {
      const chatMessage = {
        id: crypto.randomUUID(),
        roomId,
        message: String(message).slice(0, 1000),
        user: socket.user,
        createdAt: new Date().toISOString()
      };
      io.to(roomId).emit('chat:message', chatMessage);
      ack?.({ ok: true, message: chatMessage });
    });

    socket.on('voice:join', ({ roomId }) => {
      socket.join(`voice:${roomId}`);
      socket.to(`voice:${roomId}`).emit('voice:peer-joined', { user: socket.user, socketId: socket.id });
    });

    socket.on('voice:signal', (payload: VoiceSignalPayload) => {
      const event = { ...payload, fromUserId: socket.user!.id, fromSocketId: socket.id };
      if (payload.targetUserId) socket.to(`voice:${payload.roomId}`).emit('voice:signal', event);
      else socket.to(`voice:${payload.roomId}`).emit('voice:signal', event);
    });

    socket.on('admin:kick', async ({ roomId, targetSocketId }, ack) => {
      try {
        await assertCanControl(roomId, socket.user!.id);
        io.to(targetSocketId).emit('admin:kicked', { roomId });
        io.sockets.sockets.get(targetSocketId)?.leave(roomId);
        ack?.({ ok: true });
      } catch (error) {
        ack?.({ ok: false, error: (error as Error).message });
      }
    });
  });
}
