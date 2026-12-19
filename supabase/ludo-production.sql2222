-- Ludo Mahal: production database setup.
-- Safe to run again (idempotent). Run it once in Supabase SQL Editor.
-- Browsers can only read tables and call the ludo_* functions. Game state changes
-- happen inside the functions, so dice rolls, moves and turns are decided on the server.

-- ============ 1. Tables ============

create table if not exists ludo_rooms (
  code text primary key,
  size int not null check (size in (2, 3, 4)),
  rule text not null default 'classic' check (rule in ('classic', 'quick')),
  team boolean not null default false,
  status text not null default 'lobby' check (status in ('lobby', 'play', 'done')),
  turn int not null default 0,
  dice int,
  last_dice int,
  winner int,
  ranks int[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists ludo_players (
  room text not null references ludo_rooms(code) on delete cascade,
  pid text not null,
  name text not null check (char_length(name) between 1 and 14),
  av int not null default 0 check (av between 0 and 7),
  ci int not null check (ci between 0 and 3),
  is_bot boolean not null default false,
  seen_at timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  primary key (room, pid),
  unique (room, ci)
);

create table if not exists ludo_pieces (
  room text not null references ludo_rooms(code) on delete cascade,
  ci int not null,
  idx int not null,
  pos int not null default -1,
  primary key (room, ci, idx)
);

create table if not exists ludo_messages (
  id bigint generated always as identity primary key,
  room text not null references ludo_rooms(code) on delete cascade,
  name text not null check (char_length(name) between 1 and 14),
  av int not null default 0,
  text text not null check (char_length(text) between 1 and 120),
  created_at timestamptz not null default now()
);

create table if not exists ludo_reactions (
  id bigint generated always as identity primary key,
  room text not null references ludo_rooms(code) on delete cascade,
  ci int not null,
  emoji text not null check (char_length(emoji) between 1 and 8),
  created_at timestamptz not null default now()
);

-- Upgrades for a project that already ran the earlier version
alter table ludo_players add column if not exists is_bot boolean not null default false;
alter table ludo_players add column if not exists seen_at timestamptz not null default now();

alter table ludo_rooms add column if not exists ranks int[] not null default '{}';

create index if not exists ludo_messages_room_id on ludo_messages (room, id);

-- ============ 2. Row level security ============

alter table ludo_rooms enable row level security;
alter table ludo_players enable row level security;
alter table ludo_pieces enable row level security;
alter table ludo_messages enable row level security;
alter table ludo_reactions enable row level security;

drop policy if exists "ludo read rooms" on ludo_rooms;
create policy "ludo read rooms" on ludo_rooms for select using (true);
drop policy if exists "ludo read players" on ludo_players;
create policy "ludo read players" on ludo_players for select using (true);
drop policy if exists "ludo read pieces" on ludo_pieces;
create policy "ludo read pieces" on ludo_pieces for select using (true);
drop policy if exists "ludo read messages" on ludo_messages;
create policy "ludo read messages" on ludo_messages for select using (true);
drop policy if exists "ludo post messages" on ludo_messages;
create policy "ludo post messages" on ludo_messages for insert with check (true);
drop policy if exists "ludo read reactions" on ludo_reactions;
create policy "ludo read reactions" on ludo_reactions for select using (true);
drop policy if exists "ludo post reactions" on ludo_reactions;
create policy "ludo post reactions" on ludo_reactions for insert with check (true);

-- ============ 3. Realtime ============

do $$
begin
  alter publication supabase_realtime add table ludo_rooms, ludo_players, ludo_pieces, ludo_messages, ludo_reactions;
exception when duplicate_object then
  null;
end $$;

alter table ludo_rooms replica identity full;
alter table ludo_players replica identity full;
alter table ludo_pieces replica identity full;

-- ============ 4. Helpers ============

create or replace function ludo_slots(p_size int) returns int[]
language sql immutable as $$
  select case p_size when 2 then array[0, 2] when 3 then array[0, 1, 2] else array[0, 1, 2, 3] end
$$;

-- Next colour in turn order that still plays (finished players are skipped).
create or replace function ludo_next(p_room text, p_ci int) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select min(p.ci) from ludo_players p join ludo_rooms r on r.code = p.room
      where p.room = p_room and p.ci > p_ci and not (p.ci = any(r.ranks))),
    (select min(p.ci) from ludo_players p join ludo_rooms r on r.code = p.room
      where p.room = p_room and not (p.ci = any(r.ranks))))
$$;

create or replace function ludo_is_host(p_room text, p_pid text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from ludo_players
     where room = p_room and pid = p_pid
       and ci = (select min(ci) from ludo_players where room = p_room)
  )
$$;

-- One move: capture, bonus chance, ranking and turn change. Only other functions call this.
-- Bonus chance: a six, capturing a piece, or bringing a piece home.
create or replace function ludo_apply(p_room text, p_ci int, p_idx int, p_d int) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_cur int; v_new int; v_st int; v_a int; v_hits int := 0;
  v_team boolean; v_self boolean; v_won boolean; v_bonus boolean;
  v_ranks int[]; v_last int;
begin
  select pos into v_cur from ludo_pieces where room = p_room and ci = p_ci and idx = p_idx;
  v_new := case when v_cur < 0 then 0 else v_cur + p_d end;
  update ludo_pieces set pos = v_new where room = p_room and ci = p_ci and idx = p_idx;

  v_st := case p_ci when 0 then 1 when 1 then 14 when 2 then 27 else 40 end;
  v_a := case when v_new between 0 and 50 then (v_st + v_new) % 52 else -1 end;
  select team, ranks into v_team, v_ranks from ludo_rooms where code = p_room;

  if v_a >= 0 and v_a not in (1, 14, 27, 40, 9, 22, 35, 48) then
    update ludo_pieces set pos = -1
     where room = p_room and ci <> p_ci and (not v_team or ci % 2 <> p_ci % 2)
       and pos between 0 and 50
       and ((case ci when 0 then 1 when 1 then 14 when 2 then 27 else 40 end) + pos) % 52 = v_a;
    get diagnostics v_hits = row_count;
  end if;

  v_self := not exists (select 1 from ludo_pieces where room = p_room and ci = p_ci and pos <> 56);
  v_bonus := p_d = 6 or v_hits > 0 or v_new = 56;

  if v_team then
    v_won := v_self and not exists (select 1 from ludo_pieces where room = p_room and ci = (p_ci + 2) % 4 and pos <> 56);
    if v_won then
      update ludo_rooms set status = 'done', winner = p_ci, dice = null where code = p_room;
      return;
    end if;
  elsif v_self and not (p_ci = any(v_ranks)) then
    v_ranks := array_append(v_ranks, p_ci);
    v_bonus := false;
    if array_length(v_ranks, 1) >= 3 then
      -- the last player still playing is automatically 4th
      select ci into v_last from ludo_players where room = p_room and not (ci = any(v_ranks)) limit 1;
      v_ranks := array_append(v_ranks, v_last);
      update ludo_rooms set ranks = v_ranks, status = 'done', winner = v_ranks[1], dice = null where code = p_room;
      return;
    end if;
  end if;

  update ludo_rooms set ranks = v_ranks, dice = null where code = p_room;
  update ludo_rooms set turn = case when v_bonus then p_ci else ludo_next(p_room, p_ci) end where code = p_room;
end $$;

-- ============ 5. Game functions called from the app ============

create or replace function ludo_create(p_size int, p_rule text, p_team boolean, p_pid text, p_name text, p_av int)
returns text language plpgsql security definer set search_path = public as $$
declare v_code text; v_n int; v_slots int[];
begin
  if p_size not in (2, 3, 4) then raise exception 'Players 2, 3 ya 4 hone chahiye'; end if;
  if p_rule not in ('classic', 'quick') then raise exception 'Rule galat hai'; end if;
  v_code := (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
             from generate_series(1, 6));
  v_n := case when p_rule = 'quick' then 2 else 4 end;
  v_slots := ludo_slots(p_size);
  insert into ludo_rooms(code, size, rule, team) values (v_code, p_size, p_rule, p_size = 4 and p_team);
  insert into ludo_pieces(room, ci, idx, pos)
    select v_code, s.ci, g.i, -1 from unnest(v_slots) as s(ci) cross join generate_series(0, v_n - 1) as g(i);
  perform ludo_join(v_code, p_pid, p_name, p_av);
  return v_code;
end $$;

create or replace function ludo_join(p_room text, p_pid text, p_name text, p_av int) returns void
language plpgsql security definer set search_path = public as $$
declare r ludo_rooms; v_n int; v_ci int; v_name text := left(btrim(p_name), 14);
begin
  if char_length(v_name) < 1 then raise exception 'Naam likho'; end if;
  select * into r from ludo_rooms where code = p_room for update;
  if not found then raise exception 'Room nahi mila. Code check karo.'; end if;
  if exists (select 1 from ludo_players where room = p_room and pid = p_pid) then
    update ludo_players set name = v_name, av = least(greatest(p_av, 0), 7) where room = p_room and pid = p_pid;
    return;
  end if;
  if r.status <> 'lobby' then raise exception 'Game shuru ho chuka hai, tum dekh sakte ho'; end if;
  select count(*) into v_n from ludo_players where room = p_room;
  if v_n >= r.size then raise exception 'Room full hai, tum dekh sakte ho'; end if;
  -- first free seat (works even after someone left)
  select slot into v_ci from unnest(ludo_slots(r.size)) as t(slot)
   where slot not in (select ci from ludo_players where room = p_room) order by slot limit 1;
  insert into ludo_players(room, pid, name, av, ci)
    values (p_room, p_pid, v_name, least(greatest(p_av, 0), 7), v_ci);
end $$;

create or replace function ludo_leave(p_room text, p_pid text) returns void
language plpgsql security definer set search_path = public as $$
declare r ludo_rooms;
begin
  select * into r from ludo_rooms where code = p_room for update;
  if not found or r.status <> 'lobby' then raise exception 'Game shuru ho chuka hai, ab nahi chhod sakte'; end if;
  if ludo_is_host(p_room, p_pid) then raise exception 'Host room nahi chhod sakta'; end if;
  delete from ludo_players where room = p_room and pid = p_pid and not is_bot;
end $$;

create or replace function ludo_heartbeat(p_room text, p_pid text) returns void
language sql security definer set search_path = public as $$
  update ludo_players set seen_at = now() where room = p_room and pid = p_pid
$$;

create or replace function ludo_fill_bots(p_room text, p_pid text) returns void
language plpgsql security definer set search_path = public as $$
declare r ludo_rooms; v_ci int;
begin
  select * into r from ludo_rooms where code = p_room for update;
  if not found or r.status <> 'lobby' then raise exception 'Bots sirf lobby mein add ho sakte hain'; end if;
  if not ludo_is_host(p_room, p_pid) then raise exception 'Sirf host bots add kar sakta hai'; end if;
  foreach v_ci in array ludo_slots(r.size) loop
    if not exists (select 1 from ludo_players where room = p_room and ci = v_ci) then
      insert into ludo_players(room, pid, name, av, ci, is_bot)
        values (p_room, 'bot-' || p_room || '-' || v_ci, 'Bot ' || (v_ci + 1), (v_ci * 3 + 2) % 8, v_ci, true);
    end if;
  end loop;
end $$;

create or replace function ludo_start(p_room text, p_pid text) returns void
language plpgsql security definer set search_path = public as $$
declare r ludo_rooms;
begin
  select * into r from ludo_rooms where code = p_room for update;
  if not found or r.status <> 'lobby' then raise exception 'Game abhi shuru nahi ho sakta'; end if;
  if (select count(*) from ludo_players where room = p_room) <> r.size then
    raise exception 'Sab seats bhari hone ka wait karo';
  end if;
  if not ludo_is_host(p_room, p_pid) then raise exception 'Sirf host game shuru kar sakta hai'; end if;
  update ludo_rooms set status = 'play', turn = (select min(ci) from ludo_players where room = p_room)
   where code = p_room;
end $$;

create or replace function ludo_roll(p_room text, p_pid text) returns int
language plpgsql security definer set search_path = public as $$
declare r ludo_rooms; v_ci int; v_d int; v_ids int[];
begin
  select * into r from ludo_rooms where code = p_room for update;
  if not found or r.status <> 'play' or r.dice is not null then raise exception 'Abhi roll nahi ho sakta'; end if;
  select ci into v_ci from ludo_players where room = p_room and pid = p_pid;
  if v_ci is distinct from r.turn then raise exception 'Abhi tumhari baari nahi hai'; end if;

  v_d := 1 + floor(random() * 6)::int;
  select array_agg(idx order by idx) into v_ids from ludo_pieces
   where room = p_room and ci = r.turn
     and ((pos = -1 and v_d = 6) or (pos >= 0 and pos + v_d <= 56));

  update ludo_rooms set last_dice = v_d where code = p_room;
  if v_ids is null then
    update ludo_rooms set dice = null, turn = ludo_next(p_room, r.turn) where code = p_room;
  elsif array_length(v_ids, 1) = 1 then
    perform ludo_apply(p_room, r.turn, v_ids[1], v_d);
  else
    update ludo_rooms set dice = v_d where code = p_room;
  end if;
  return v_d;
end $$;

create or replace function ludo_move(p_room text, p_pid text, p_idx int) returns void
language plpgsql security definer set search_path = public as $$
declare r ludo_rooms; v_ci int;
begin
  select * into r from ludo_rooms where code = p_room for update;
  if not found or r.status <> 'play' or r.dice is null then raise exception 'Abhi piece nahi chal sakti'; end if;
  select ci into v_ci from ludo_players where room = p_room and pid = p_pid;
  if v_ci is distinct from r.turn then raise exception 'Abhi tumhari baari nahi hai'; end if;
  if not exists (
    select 1 from ludo_pieces
     where room = p_room and ci = v_ci and idx = p_idx
       and ((pos = -1 and r.dice = 6) or (pos >= 0 and pos + r.dice <= 56))
  ) then
    raise exception 'Ye piece abhi nahi chal sakti';
  end if;
  perform ludo_apply(p_room, v_ci, p_idx, r.dice);
end $$;

-- A bot takes its whole turn. Any human in the room can trigger it, so a game
-- keeps moving even when the host is offline.
create or replace function ludo_bot_step(p_room text, p_pid text) returns void
language plpgsql security definer set search_path = public as $$
declare r ludo_rooms; v_d int; v_ids int[];
begin
  if not exists (select 1 from ludo_players where room = p_room and pid = p_pid and not is_bot) then
    raise exception 'Sirf game ke player bot ki chaal chala sakte hain';
  end if;
  select * into r from ludo_rooms where code = p_room for update;
  if not found or r.status <> 'play' or r.dice is not null then return; end if;
  if not exists (select 1 from ludo_players where room = p_room and ci = r.turn and is_bot) then return; end if;

  v_d := 1 + floor(random() * 6)::int;
  select array_agg(idx) into v_ids from ludo_pieces
   where room = p_room and ci = r.turn
     and ((pos = -1 and v_d = 6) or (pos >= 0 and pos + v_d <= 56));
  update ludo_rooms set last_dice = v_d where code = p_room;
  if v_ids is null then
    update ludo_rooms set turn = ludo_next(p_room, r.turn) where code = p_room;
  else
    perform ludo_apply(p_room, r.turn, v_ids[1 + floor(random() * array_length(v_ids, 1))::int], v_d);
  end if;
end $$;

create or replace function ludo_again(p_room text, p_pid text) returns void
language plpgsql security definer set search_path = public as $$
declare r ludo_rooms;
begin
  select * into r from ludo_rooms where code = p_room for update;
  if not found or r.status <> 'done' then raise exception 'Abhi game khatam nahi hua'; end if;
  if not ludo_is_host(p_room, p_pid) then raise exception 'Sirf host dobara khel shuru kar sakta hai'; end if;
  update ludo_pieces set pos = -1 where room = p_room;
  update ludo_rooms set status = 'play', winner = null, ranks = '{}', dice = null, last_dice = null,
    turn = (select min(ci) from ludo_players where room = p_room)
   where code = p_room;
end $$;

-- Deletes rooms older than 2 days. Run it hourly with pg_cron if the extension is on:
-- select cron.schedule('ludo-cleanup', '0 * * * *', 'select ludo_cleanup()');
create or replace function ludo_cleanup() returns int
language sql security definer set search_path = public as $$
  with d as (delete from ludo_rooms where created_at < now() - interval '2 days' returning 1)
  select count(*)::int from d
$$;

-- ============ 6. Permissions ============

grant execute on function ludo_create(int, text, boolean, text, text, int) to anon, authenticated;
grant execute on function ludo_join(text, text, text, int) to anon, authenticated;
grant execute on function ludo_leave(text, text) to anon, authenticated;
grant execute on function ludo_heartbeat(text, text) to anon, authenticated;
grant execute on function ludo_fill_bots(text, text) to anon, authenticated;
grant execute on function ludo_start(text, text) to anon, authenticated;
grant execute on function ludo_roll(text, text) to anon, authenticated;
grant execute on function ludo_move(text, text, int) to anon, authenticated;
grant execute on function ludo_bot_step(text, text) to anon, authenticated;
grant execute on function ludo_again(text, text) to anon, authenticated;

revoke execute on function ludo_apply(text, int, int, int) from public, anon, authenticated;
revoke execute on function ludo_next(text, int) from public, anon, authenticated;
revoke execute on function ludo_is_host(text, text) from public, anon, authenticated;
revoke execute on function ludo_slots(int) from public, anon, authenticated;
revoke execute on function ludo_cleanup() from public, anon, authenticated;
