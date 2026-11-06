create table if not exists users (
  id text primary key,
  username text unique not null,
  password_hash text,
  created_at timestamptz not null default now()
);

create table if not exists rooms (
  id text primary key,
  owner_id text not null references users(id) on delete cascade,
  name text not null,
  visibility text not null check (visibility in ('public', 'private')),
  invite_code text unique not null,
  media_url text not null,
  media_provider text not null check (media_provider in ('youtube', 'mp4')),
  created_at timestamptz not null default now()
);

create table if not exists room_members (
  room_id text not null references rooms(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'member')) default 'member',
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists playback_state (
  room_id text primary key references rooms(id) on delete cascade,
  is_playing boolean not null default false,
  position_seconds double precision not null default 0,
  media_url text not null,
  media_provider text not null check (media_provider in ('youtube', 'mp4')),
  updated_at_ms bigint not null,
  updated_by text not null references users(id)
);

create index if not exists idx_rooms_visibility_created_at on rooms (visibility, created_at desc);
create index if not exists idx_room_members_user_id on room_members (user_id);
