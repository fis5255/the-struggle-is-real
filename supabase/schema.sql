-- Struggle Community: database setup. Paste into Supabase > SQL Editor > Run.
-- Row Level Security is ON with NO policies, so the public anon key cannot read or write
-- these tables at all. Only the Edge Function (using the service role) can.

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  room text not null check (room in ('anxious','low','lonely','latenight','wins')),
  handle text not null check (handle ~ '^[A-Za-z0-9]{3,24}$'),
  author text not null check (author ~ '^[a-z0-9]{8,40}$'),
  text text not null check (char_length(text) between 1 and 280),
  ts bigint not null default (extract(epoch from now()) * 1000)::bigint,
  hidden boolean not null default false,
  ip_hash text
);
create index if not exists messages_room_ts on messages (room, ts);
create index if not exists messages_author_ts on messages (author, ts);

create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references messages(id) on delete cascade,
  reporter text not null check (reporter ~ '^[a-z0-9]{8,40}$'),
  created_at timestamptz not null default now(),
  unique (message_id, reporter)
);

alter table messages enable row level security;
alter table reports enable row level security;

-- Delete chat after 7 days (needs the pg_cron extension: Database > Extensions > pg_cron).
-- Run this part separately once pg_cron is enabled:
-- select cron.schedule('struggle-cleanup', '17 * * * *',
--   $$ delete from messages where ts < (extract(epoch from now() - interval '7 days') * 1000)::bigint $$);

-- Moderator view of reported messages (use in the Supabase Table Editor):
create or replace view reported_messages with (security_invoker = true) as
  select m.id, m.room, m.handle, m.text, m.hidden, count(r.id) as reports
  from messages m join reports r on r.message_id = m.id
  group by m.id order by reports desc;

-- New Supabase projects do not auto-grant API access to new tables. The Edge Function needs this:
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.messages, public.reports to service_role;
grant select on public.reported_messages to service_role;

-- Auto-hold: risky or abusive messages wait for a moderator (held = true) and are not shown to anyone.
alter table messages add column if not exists held boolean not null default false;
create or replace view moderation_queue with (security_invoker = true) as
  select m.id, m.room, m.handle, m.author, m.text, m.held, m.hidden, m.ts,
         (select count(*) from reports r where r.message_id = m.id) as reports
  from messages m
  where (m.held or exists (select 1 from reports r where r.message_id = m.id)) and not m.hidden
  order by m.ts desc;
grant select on public.moderation_queue to service_role;
-- To approve a held message: update messages set held = false where id = '<id>';
-- To remove one: update messages set hidden = true where id = '<id>';
