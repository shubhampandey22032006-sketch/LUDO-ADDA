-- Ludo Mahal: run once in Supabase > SQL Editor.
create table if not exists ludo_rooms (
  code text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table ludo_rooms enable row level security;

drop policy if exists "ludo rooms read" on ludo_rooms;
create policy "ludo rooms read" on ludo_rooms for select using (true);

drop policy if exists "ludo rooms insert" on ludo_rooms;
create policy "ludo rooms insert" on ludo_rooms for insert with check (true);

drop policy if exists "ludo rooms update" on ludo_rooms;
create policy "ludo rooms update" on ludo_rooms for update using (true) with check (true);

-- Realtime: push room changes to every connected player.
do $$
begin
  alter publication supabase_realtime add table ludo_rooms;
exception when duplicate_object then
  null;
end $$;
alter table ludo_rooms replica identity full;

-- Optional housekeeping: delete rooms older than 2 days (run hourly with pg_cron if enabled).
-- select cron.schedule('ludo-rooms-cleanup', '0 * * * *', $$delete from ludo_rooms where updated_at < now() - interval '2 days'$$);
