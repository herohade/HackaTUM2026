-- Munich sports: community backend (Supabase / Postgres).
--
-- Courts come from OpenStreetMap in the app; this database only stores what
-- people do there: memberships, check-ins, matches and votes.
--
-- Privacy: we never store anyone's location. check_in() gets the phone's
-- position, works out the distance to the court and keeps only "verified".
-- Everyone uses the app through anonymous sign-in, so the role is always
-- `authenticated`; row-level security decides what each person may change.

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 30),
  created_at timestamptz not null default now()
);

-- Every new (anonymous) user gets a profile with a placeholder name.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name) values (new.id, 'Player ' || upper(substr(new.id::text, 1, 4)));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Courts: a copy of the OSM court the first time someone interacts with it.
-- Needed for the distance check and for notification texts.
-- ---------------------------------------------------------------------------

create table public.courts (
  id text primary key check (char_length(id) <= 80),
  sport text not null check (char_length(sport) <= 30),
  name text check (char_length(name) <= 120),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Community
-- ---------------------------------------------------------------------------

create table public.memberships (
  court_id text not null references public.courts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (court_id, user_id)
);
create index memberships_user_idx on public.memberships (user_id);

create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  court_id text not null references public.courts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  until timestamptz not null,
  -- The phone was within 150 m of the court. Only verified check-ins score.
  verified boolean not null default false
);
create index check_ins_court_created_idx on public.check_ins (court_id, created_at desc);
create index check_ins_user_until_idx on public.check_ins (user_id, until);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  court_id text not null references public.courts (id) on delete cascade,
  sport text not null check (char_length(sport) <= 30),
  title text not null check (char_length(trim(title)) between 1 and 60),
  starts_at timestamptz not null,
  spots int not null check (spots between 2 and 22),
  level text not null default 'casual' check (level in ('casual', 'intermediate', 'competitive')),
  note text check (char_length(note) <= 280),
  host_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index matches_court_starts_idx on public.matches (court_id, starts_at);

create table public.match_players (
  match_id uuid not null references public.matches (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (match_id, user_id)
);

create table public.votes (
  court_id text not null references public.courts (id) on delete cascade,
  topic text not null check (topic in ('access', 'hours')),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- access: public | restricted | private; hours: 24/7 | dusk | after-school | HH-HH
  value text not null check (value ~ '^(public|restricted|private|24/7|dusk|after-school|[0-2][0-9]-[0-2][0-9])$'),
  updated_at timestamptz not null default now(),
  primary key (court_id, topic, user_id)
);

-- Expo push tokens, so members can be notified about check-ins.
create table public.push_tokens (
  token text primary key check (char_length(token) <= 200),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Logic
-- ---------------------------------------------------------------------------

-- Great-circle distance in metres.
create function public.distance_m(lat1 double precision, lon1 double precision, lat2 double precision, lon2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371000 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)
  ))
$$;

-- Check in at a court. Ends your previous check-in. p_lat/p_lon are the
-- phone's position; they are only used for the distance check, never stored.
create function public.check_in(p_court_id text, p_minutes int, p_lat double precision, p_lon double precision)
returns public.check_ins
language plpgsql security definer set search_path = public as $$
declare
  c public.courts;
  d double precision;
  result public.check_ins;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  select * into c from public.courts where id = p_court_id;
  if not found then
    raise exception 'Unknown court %', p_court_id;
  end if;

  if p_lat is not null and p_lon is not null then
    d := public.distance_m(p_lat, p_lon, c.lat, c.lon);
  end if;

  update public.check_ins set until = now() where user_id = auth.uid() and until > now();

  insert into public.check_ins (court_id, user_id, until, verified)
  values (
    p_court_id,
    auth.uid(),
    now() + make_interval(mins => least(greatest(coalesce(p_minutes, 60), 15), 240)),
    coalesce(d <= 150, false)
  )
  returning * into result;
  return result;
end $$;

create function public.check_out() returns void
language sql security definer set search_path = public as $$
  update public.check_ins set until = now() where user_id = auth.uid() and until > now();
$$;

create function public.register_push_token(p_token text) returns void
language sql security definer set search_path = public as $$
  insert into public.push_tokens (token, user_id) values (p_token, auth.uid())
  on conflict (token) do update set user_id = auth.uid(), updated_at = now();
$$;

-- The host plays in their own match.
create function public.add_host_as_player() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.match_players (match_id, user_id) values (new.id, new.host_id);
  return new;
end $$;

create trigger matches_add_host
  after insert on public.matches
  for each row execute function public.add_host_as_player();

-- Nobody can join a full match.
create function public.enforce_match_capacity() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  max_spots int;
  taken int;
begin
  select spots into max_spots from public.matches where id = new.match_id for update;
  select count(*) into taken from public.match_players where match_id = new.match_id;
  if taken >= max_spots then
    raise exception 'Match is full';
  end if;
  return new;
end $$;

create trigger match_players_capacity
  before insert on public.match_players
  for each row execute function public.enforce_match_capacity();

-- ---------------------------------------------------------------------------
-- Row-level security: everyone can read community data; you change only your own.
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.courts enable row level security;
alter table public.memberships enable row level security;
alter table public.check_ins enable row level security;
alter table public.matches enable row level security;
alter table public.match_players enable row level security;
alter table public.votes enable row level security;
alter table public.push_tokens enable row level security;

create policy "read profiles" on public.profiles for select to authenticated using (true);
create policy "rename yourself" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "read courts" on public.courts for select to authenticated using (true);
create policy "add courts" on public.courts for insert to authenticated with check (true);

create policy "read memberships" on public.memberships for select to authenticated using (true);
create policy "join" on public.memberships for insert to authenticated with check (user_id = auth.uid());
create policy "leave" on public.memberships for delete to authenticated using (user_id = auth.uid());

-- Check-ins are written only through check_in() / check_out().
create policy "read check-ins" on public.check_ins for select to authenticated using (true);

create policy "read matches" on public.matches for select to authenticated using (true);
create policy "host matches" on public.matches for insert to authenticated with check (host_id = auth.uid());
create policy "cancel own matches" on public.matches for delete to authenticated using (host_id = auth.uid());

create policy "read players" on public.match_players for select to authenticated using (true);
create policy "join matches" on public.match_players for insert to authenticated with check (user_id = auth.uid());
create policy "leave matches" on public.match_players for delete to authenticated using (user_id = auth.uid());

create policy "read votes" on public.votes for select to authenticated using (true);
create policy "vote" on public.votes for insert to authenticated with check (user_id = auth.uid());
create policy "change vote" on public.votes for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "take back vote" on public.votes for delete to authenticated using (user_id = auth.uid());

-- Push tokens are private: only the Edge Function (service role) reads them all.
-- Written through register_push_token(), because a phone's token can move to a
-- new anonymous user after a reinstall.
create policy "see own push tokens" on public.push_tokens for select to authenticated using (user_id = auth.uid());
create policy "remove own push tokens" on public.push_tokens for delete to authenticated using (user_id = auth.uid());

-- RPCs: only signed-in users.
revoke execute on function public.check_in(text, int, double precision, double precision) from public, anon;
revoke execute on function public.check_out() from public, anon;
revoke execute on function public.register_push_token(text) from public, anon;
grant execute on function public.register_push_token(text) to authenticated;
grant execute on function public.check_in(text, int, double precision, double precision) to authenticated;
grant execute on function public.check_out() to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime: the app reloads a table when it changes (live check-ins, matches…).
-- ---------------------------------------------------------------------------

alter publication supabase_realtime
  add table public.memberships, public.check_ins, public.matches, public.match_players, public.votes;
