/**
 * SQLite database (one file, default server/data/munich-sports.db).
 *
 * Courts come from OpenStreetMap in the app; this database stores what people
 * do there. Times are milliseconds since 1970 (what the app uses).
 * Privacy: nobody's location is stored. The check-in route gets the phone's
 * position, computes the distance to the court and keeps only "verified".
 */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const SCHEMA = `
create table if not exists users (
  id text primary key,
  token_hash text not null unique,
  name text not null check (length(trim(name)) between 1 and 30),
  created_at integer not null
);

-- Copy of an OSM court the first time someone uses it (distance check, notification texts).
create table if not exists courts (
  id text primary key check (length(id) between 1 and 80),
  sport text not null check (length(sport) <= 30),
  name text check (name is null or length(name) <= 120),
  lat real not null check (lat between -90 and 90),
  lon real not null check (lon between -180 and 180),
  created_at integer not null
);

-- The court list behind GET /courts: what the last refresh from OpenStreetMap
-- answered (see src/courts-cache.ts). One row (id = 1); 'data' is the JSON the
-- app receives.
create table if not exists courts_cache (
  id integer primary key check (id = 1),
  data text not null,
  fetched_at integer not null
);

create table if not exists memberships (
  court_id text not null references courts (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  joined_at integer not null,
  primary key (court_id, user_id)
);
create index if not exists memberships_user_idx on memberships (user_id);

create table if not exists check_ins (
  id text primary key,
  court_id text not null references courts (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  created_at integer not null,
  until integer not null,
  -- The phone was within 150 m of the court. Only verified check-ins score.
  verified integer not null check (verified in (0, 1))
);
create index if not exists check_ins_court_idx on check_ins (court_id, created_at);
create index if not exists check_ins_user_idx on check_ins (user_id, until);

create table if not exists matches (
  id text primary key,
  court_id text not null references courts (id) on delete cascade,
  sport text not null check (length(sport) <= 30),
  title text not null check (length(trim(title)) between 1 and 60),
  starts_at integer not null,
  spots integer not null check (spots between 2 and 22),
  level text not null check (level in ('casual', 'intermediate', 'competitive')),
  note text check (note is null or length(note) <= 280),
  host_id text not null references users (id) on delete cascade,
  created_at integer not null
);
create index if not exists matches_court_idx on matches (court_id, starts_at);

create table if not exists match_players (
  match_id text not null references matches (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  joined_at integer not null,
  primary key (match_id, user_id)
);

create table if not exists votes (
  court_id text not null references courts (id) on delete cascade,
  topic text not null check (topic in ('access', 'hours')),
  user_id text not null references users (id) on delete cascade,
  value text not null check (length(value) <= 20),
  updated_at integer not null,
  primary key (court_id, topic, user_id)
);

-- Photos people took of their court. The image itself is a file: data/photos/<id>.<ext>.
create table if not exists court_photos (
  id text primary key,
  court_id text not null references courts (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  mime text not null check (mime in ('image/jpeg', 'image/png')),
  bytes integer not null,
  created_at integer not null
);
create index if not exists court_photos_court_idx on court_photos (court_id, created_at);

-- Expo push tokens; never sent to other users.
create table if not exists push_tokens (
  token text primary key check (length(token) <= 200),
  user_id text not null references users (id) on delete cascade,
  updated_at integer not null
);

-- One row per signed-in phone, so logging in on a second phone doesn't sign out the first.
create table if not exists sessions (
  token_hash text primary key,
  user_id text not null references users (id) on delete cascade,
  created_at integer not null
);
create index if not exists sessions_user_idx on sessions (user_id);

create table if not exists buddy_requests (
  id text primary key check (length(id) between 1 and 80),
  court_id text not null references courts (id) on delete cascade,
  sport text not null check (length(sport) <= 30),
  from_user_id text not null references users (id) on delete cascade,
  to_user_id text not null references users (id) on delete cascade,
  created_at integer not null,
  expires_at integer not null,
  answer_kind text check (answer_kind is null or answer_kind in ('accepted', 'declined')),
  answer_at integer,
  game_id text
);
create index if not exists buddy_requests_court_idx on buddy_requests (court_id, created_at);
create index if not exists buddy_requests_users_idx on buddy_requests (from_user_id, to_user_id, created_at);

create table if not exists games (
  id text primary key check (length(id) between 1 and 80),
  court_id text not null references courts (id) on delete cascade,
  sport text not null check (length(sport) <= 30),
  player_a_id text not null references users (id) on delete cascade,
  player_b_id text not null references users (id) on delete cascade,
  created_at integer not null,
  best_of integer not null check (best_of in (1, 3)),
  request_id text references buddy_requests (id) on delete set null,
  decider_of text,
  decider_id text,
  result_kind text not null check (result_kind in ('open', 'friendly', 'ranked')),
  friendly_at integer
);
create index if not exists games_court_idx on games (court_id, created_at);
create index if not exists games_players_idx on games (player_a_id, player_b_id, created_at);

create table if not exists game_entries (
  game_id text not null references games (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  score_a integer not null check (score_a >= 0),
  score_b integer not null check (score_b >= 0),
  entered_at integer not null,
  primary key (game_id, user_id)
);
`;

/**
 * Columns added to tables that already exist in older database files.
 * users: email accounts (email + scrypt password hash) and the account's home spot,
 * and avatar colour, so they follow the account to another phone. Anonymous accounts leave them null.
 * sessions: last_used_at, so a session nobody uses any more ends (see sessionIdleMs in app.ts).
 */
const ADDED_COLUMNS: { table: string; column: string; type: string }[] = [
  { table: 'users', column: 'email', type: 'text' },
  { table: 'users', column: 'password_hash', type: 'text' },
  { table: 'users', column: 'home_court_id', type: 'text' },
  { table: 'users', column: 'district', type: 'text' },
  { table: 'users', column: 'avatar_color', type: 'text' },
  // When the session was last used (rounded to about a day); null until its first use after this column arrived.
  { table: 'sessions', column: 'last_used_at', type: 'integer' },
];

function migrate(db: DatabaseSync) {
  for (const { table, column, type } of ADDED_COLUMNS) {
    const columns = db.prepare(`pragma table_info(${table})`).all() as { name: string }[];
    if (!columns.some((c) => c.name === column)) db.exec(`alter table ${table} add column ${column} ${type}`);
  }
  db.exec('create unique index if not exists users_email_idx on users (email) where email is not null');
}

export type Db = DatabaseSync;

export function openDb(path: string): Db {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('pragma journal_mode = wal; pragma foreign_keys = on; pragma busy_timeout = 5000;');
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

/** Runs fn in a transaction; rolls back if it throws. */
export function tx<T>(db: Db, fn: () => T): T {
  db.exec('begin immediate');
  try {
    const result = fn();
    db.exec('commit');
    return result;
  } catch (e) {
    db.exec('rollback');
    throw e;
  }
}
