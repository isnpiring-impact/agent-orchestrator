-- Agent Orchestra schema (per-user). Run in the Supabase SQL editor.
-- Sign-in is Supabase Auth (Google). Every row belongs to a user. The server uses the service role,
-- so Row Level Security is on with no policies: nothing is reachable from the browser directly.

create table if not exists api_keys (
  user_id uuid primary key references auth.users(id) on delete cascade,
  key_hash text not null unique,
  key_enc text not null,
  key_prefix text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create table if not exists agents (
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  role text not null default '',
  instructions text not null default '',
  color text not null default '#CC5500',
  last_seen_at timestamptz,
  primary key (user_id, name)
);
-- For databases created before last_seen_at existed (safe to run again):
alter table agents add column if not exists last_seen_at timestamptz;

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null default '',
  assigned_to text,
  created_by text not null default 'human',
  status text not null default 'open' check (status in ('open','claimed','done')),
  claimed_by text,
  result text,
  repeat_minutes int,
  reported boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tasks_user_status on tasks (user_id, status);

create table if not exists links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  from_agent text not null,
  to_agent text not null,
  unique (user_id, from_agent, to_agent)
);

alter table api_keys enable row level security;
alter table agents enable row level security;
alter table tasks enable row level security;
alter table links enable row level security;
