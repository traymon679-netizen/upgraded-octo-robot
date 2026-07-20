import Database, { Database as DatabaseType } from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '..', '..', 'streak.db');

const db: DatabaseType = new Database(DB_PATH);

// Enable WAL mode for concurrent reads
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id                    INTEGER PRIMARY KEY AUTOINCREMENT,
    email                 TEXT NOT NULL UNIQUE,
    password_hash         TEXT NOT NULL,
    name                  TEXT NOT NULL,
    bio                   TEXT DEFAULT '',
    gender                TEXT NOT NULL,
    birth_date            TEXT NOT NULL,
    prefer_gender         TEXT NOT NULL DEFAULT 'all',
    prefer_age_min        INTEGER NOT NULL DEFAULT 18,
    prefer_age_max        INTEGER NOT NULL DEFAULT 99,
    location              TEXT DEFAULT '',
    photos                TEXT NOT NULL DEFAULT '[]',
    streak_count          INTEGER NOT NULL DEFAULT 0,
    streak_start_date     TEXT,
    last_weekly_checkin   TEXT,
    is_premium            INTEGER NOT NULL DEFAULT 0,
    streak_freezes_remaining INTEGER NOT NULL DEFAULT 0,
    last_freeze_refill_quarter TEXT,
    created_at            TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
  CREATE INDEX IF NOT EXISTS idx_users_streak ON users(streak_count, last_weekly_checkin);

  CREATE TABLE IF NOT EXISTS swipes (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    swiper_id   INTEGER NOT NULL REFERENCES users(id),
    swiped_id   INTEGER NOT NULL REFERENCES users(id),
    direction   TEXT NOT NULL,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_swipes_dedup ON swipes(swiper_id, swiped_id);
  CREATE INDEX IF NOT EXISTS idx_swipes_swiped ON swipes(swiped_id, direction);

  CREATE TABLE IF NOT EXISTS matches (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user1_id    INTEGER NOT NULL REFERENCES users(id),
    user2_id    INTEGER NOT NULL REFERENCES users(id),
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_matches_pair ON matches(
    MIN(user1_id, user2_id),
    MAX(user1_id, user2_id)
  );
  CREATE INDEX IF NOT EXISTS idx_matches_user1 ON matches(user1_id);
  CREATE INDEX IF NOT EXISTS idx_matches_user2 ON matches(user2_id);

  CREATE TABLE IF NOT EXISTS messages (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    match_id    INTEGER NOT NULL REFERENCES matches(id),
    sender_id   INTEGER NOT NULL REFERENCES users(id),
    text        TEXT NOT NULL,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_messages_match ON messages(match_id, created_at);

  CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id),
    token       TEXT NOT NULL UNIQUE,
    expires_at  TEXT NOT NULL,
    used        INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_reset_tokens_token ON password_reset_tokens(token);
`);

export default db;
