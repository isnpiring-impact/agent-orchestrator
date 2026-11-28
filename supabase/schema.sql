-- Run in the Supabase SQL editor.
create table if not exists agents (
  name text primary key,
  role text not null default '',
  instructions text not null default '',
  color text not null default '#CC5500'
);

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null default '',
  assigned_to text,
  created_by text not null default 'human',
  status text not null default 'open' check (status in ('open','claimed','done')),
  claimed_by text,
  result text,
  repeat_minutes int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists links (
  id uuid primary key default gen_random_uuid(),
  from_agent text not null,
  to_agent text not null,
  unique (from_agent, to_agent)
);

-- Server uses the service role key, so lock everything else out.
alter table agents enable row level security;
alter table tasks enable row level security;
alter table links enable row level security;

insert into agents (name, role, instructions, color) values
  ('Claude', 'Builder', 'Build what the task asks for. Post the finished result back.', '#CC5500'),
  ('Codex', 'Coder', 'Write clean code or short text. Keep results small and exact.', '#111111'),
  ('Muse', 'Coordinator', 'Break big tasks into smaller ones and assign them to the right agent.', '#8A5A2B')
on conflict (name) do nothing;
