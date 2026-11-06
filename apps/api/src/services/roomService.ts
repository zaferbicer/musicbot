import { nanoid } from 'nanoid';
import { query } from '../db/pool.js';
import type { MediaProvider, PlaybackState, Role, Visibility } from '../types/domain.js';

export interface CreateRoomInput {
  ownerId: string;
  name: string;
  visibility: Visibility;
  mediaUrl: string;
  mediaProvider: MediaProvider;
}

export async function createRoom(input: CreateRoomInput) {
  const roomId = nanoid(12);
  const inviteCode = nanoid(8);
  const result = await query(
    `insert into rooms (id, owner_id, name, visibility, invite_code, media_url, media_provider)
     values ($1, $2, $3, $4, $5, $6, $7) returning *`,
    [roomId, input.ownerId, input.name, input.visibility, inviteCode, input.mediaUrl, input.mediaProvider]
  );
  await query('insert into room_members (room_id, user_id, role) values ($1, $2, $3)', [roomId, input.ownerId, 'owner']);
  await upsertPlayback({
    roomId,
    isPlaying: false,
    positionSeconds: 0,
    mediaUrl: input.mediaUrl,
    mediaProvider: input.mediaProvider,
    updatedAt: Date.now(),
    updatedBy: input.ownerId
  });
  return result.rows[0];
}

export async function listPublicRooms() {
  const result = await query(
    `select rooms.*, count(room_members.user_id)::int as member_count
     from rooms left join room_members on rooms.id = room_members.room_id
     where rooms.visibility = 'public'
     group by rooms.id order by rooms.created_at desc limit 50`
  );
  return result.rows;
}

export async function joinRoom(roomIdOrInvite: string, userId: string) {
  const result = await query('select * from rooms where id = $1 or invite_code = $1', [roomIdOrInvite]);
  const room = result.rows[0];
  if (!room) return null;
  await query(
    `insert into room_members (room_id, user_id, role) values ($1, $2, 'member')
     on conflict (room_id, user_id) do nothing`,
    [room.id, userId]
  );
  return room;
}

export async function getMembership(roomId: string, userId: string) {
  const result = await query<{ role: Role }>('select role from room_members where room_id = $1 and user_id = $2', [roomId, userId]);
  return result.rows[0] ?? null;
}

export async function assertCanControl(roomId: string, userId: string) {
  const member = await getMembership(roomId, userId);
  if (!member || !['owner', 'admin'].includes(member.role)) {
    throw new Error('Only room owners and admins can control playback');
  }
}

export async function upsertPlayback(state: PlaybackState) {
  await query(
    `insert into playback_state (room_id, is_playing, position_seconds, media_url, media_provider, updated_at_ms, updated_by)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (room_id) do update set
       is_playing = excluded.is_playing,
       position_seconds = excluded.position_seconds,
       media_url = excluded.media_url,
       media_provider = excluded.media_provider,
       updated_at_ms = excluded.updated_at_ms,
       updated_by = excluded.updated_by`,
    [state.roomId, state.isPlaying, state.positionSeconds, state.mediaUrl, state.mediaProvider, state.updatedAt, state.updatedBy]
  );
}

export async function getPlayback(roomId: string) {
  const result = await query('select * from playback_state where room_id = $1', [roomId]);
  return result.rows[0] ?? null;
}
