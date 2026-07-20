# Streak — Architecture & Data Model

> **Blueprint document** — ratified by the business plan (2026-07-20). All subsequent build tasks derive from this spec.

---

## 1. System Architecture

```
┌──────────────────────────────────────────────────────┐
│                    Browser (Client)                   │
│  React SPA (Vite + Tailwind)                         │
│  - Auth pages (Login/Register)                       │
│  - Main shell (Discover, Matches, Chat, Profile)      │
│  - JWT in localStorage, Bearer header on every req    │
└──────────────────────┬───────────────────────────────┘
                       │  HTTP (JSON)
                       ▼
┌──────────────────────────────────────────────────────┐
│              Express Server (port 3001)               │
│  - REST API (/api/*)                                  │
│  - JWT verification middleware                        │
│  - Streak check-in logic (cron or on-request)         │
│  - Serves React static build in production            │
└──────────────────────┬───────────────────────────────┘
                       │  better-sqlite3 (sync)
                       ▼
┌──────────────────────────────────────────────────────┐
│              SQLite (single file: streak.db)          │
│  Tables: users, swipes, matches, messages             │
│  WAL mode enabled for concurrent reads                │
└──────────────────────────────────────────────────────┘
```

**Key decisions:**

- **Single process, two ports in dev**: Vite dev server on `:3000` (public), Express API on `:3001` (loopback). The Vite dev server proxies `/api` to Express. In production, Express serves the built React files directly on `:3000` — no second process.
- **SQLite with `better-sqlite3`** — synchronous API, zero-dependency, trivially small memory footprint. Perfect for sandbox.
- **No ORM** — raw SQL via `better-sqlite3`. Keeps things explicit, debuggable, and avoids the memory overhead of an ORM layer.
- **Migration from TanStack Start**: The existing site template (`/home/team/shared/site`) uses TanStack Start. This architecture replaces it with a simpler Vite + Express split. The `site/` directory becomes the React frontend; a new `server/` directory (sibling to `site/`) holds Express.

**Directory layout (post-build):**

```
/home/team/shared/
  site/                  # Vite React app (frontend)
    src/
      components/        # React components
      pages/             # Page-level components
      hooks/             # Custom hooks (useAuth, useStreak, etc.)
      api.ts             # API client (fetch wrappers)
    vite.config.ts       # Vite config with /api proxy
    package.json
  server/                # Express backend
    src/
      index.ts           # Express entry point
      db.ts              # SQLite connection + schema init
      routes/            # Route modules (auth, profile, discovery, etc.)
      middleware/         # JWT auth middleware
      streak.ts          # Streak check-in logic
    package.json
  streak.db              # SQLite database file (gitignored)
  architecture.md        # This document
```

---

## 2. Database Schema

### `users`

```sql
CREATE TABLE users (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  email                 TEXT NOT NULL UNIQUE,
  password_hash         TEXT NOT NULL,
  name                  TEXT NOT NULL,
  bio                   TEXT DEFAULT '',
  gender                TEXT NOT NULL,                -- 'male', 'female', 'non-binary', 'other'
  birth_date            TEXT NOT NULL,                -- ISO date 'YYYY-MM-DD'
  prefer_gender         TEXT NOT NULL DEFAULT 'all',  -- 'male', 'female', 'non-binary', 'all'
  prefer_age_min        INTEGER NOT NULL DEFAULT 18,
  prefer_age_max        INTEGER NOT NULL DEFAULT 99,
  location              TEXT DEFAULT '',              -- free-text city/area
  photos                TEXT NOT NULL DEFAULT '[]',   -- JSON array of URL strings
  streak_count          INTEGER NOT NULL DEFAULT 0,
  streak_start_date     TEXT,                         -- ISO date; NULL if streak is 0
  last_weekly_checkin   TEXT,                         -- ISO date of most recent checkin in current streak
  is_premium            INTEGER NOT NULL DEFAULT 0,   -- boolean: 0 or 1
  streak_freezes_remaining INTEGER NOT NULL DEFAULT 0,
  last_freeze_refill_quarter TEXT,                    -- e.g. '2026-Q3'
  created_at            TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_streak ON users(streak_count, last_weekly_checkin);
```

### `swipes`

Every swipe (like or pass) is recorded. A user cannot see profiles they've already swiped on.

```sql
CREATE TABLE swipes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  swiper_id   INTEGER NOT NULL REFERENCES users(id),
  swiped_id   INTEGER NOT NULL REFERENCES users(id),
  direction   TEXT NOT NULL,              -- 'like' or 'pass'
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX idx_swipes_dedup ON swipes(swiper_id, swiped_id);
CREATE INDEX idx_swipes_swiped ON swipes(swiped_id, direction);
```

The unique index on `(swiper_id, swiped_id)` enforces one swipe per pair — a user can't swipe twice on the same person (they'd need to unmatch/delete first).

### `matches`

Created when user A likes user B *and* user B likes user A. The row is inserted by the POST /api/swipe handler when it detects a mutual like.

```sql
CREATE TABLE matches (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user1_id    INTEGER NOT NULL REFERENCES users(id),
  user2_id    INTEGER NOT NULL REFERENCES users(id),
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX idx_matches_pair ON matches(
  MIN(user1_id, user2_id),
  MAX(user1_id, user2_id)
);
CREATE INDEX idx_matches_user1 ON matches(user1_id);
CREATE INDEX idx_matches_user2 ON matches(user2_id);
```

The computed unique index on `(MIN, MAX)` prevents duplicate match rows. The helper indexes speed up "list my matches" queries.

### `messages`

```sql
CREATE TABLE messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id    INTEGER NOT NULL REFERENCES matches(id),
  sender_id   INTEGER NOT NULL REFERENCES users(id),
  text        TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_messages_match ON messages(match_id, created_at);
```

### Schema initialization

The `db.ts` module on server start:
1. Opens `streak.db` with WAL mode (`PRAGMA journal_mode=WAL`)
2. Runs `CREATE TABLE IF NOT EXISTS ...` for all four tables
3. Enables foreign keys (`PRAGMA foreign_keys=ON`)

---

## 3. API Routes

All routes return JSON. Authenticated routes require `Authorization: Bearer <token>` header.

### Auth

| Method | Path | Auth | Body / Params | Response |
|--------|------|------|---------------|----------|
| POST | `/api/auth/register` | No | `{ email, password, name, gender, birth_date }` | `{ token, user }` |
| POST | `/api/auth/login` | No | `{ email, password }` | `{ token, user }` |

**Password hashing**: `bcryptjs` (pure JS, no native deps) with 10 salt rounds.

**JWT**: `jsonwebtoken` package. Token payload: `{ userId, email }`. Expires in 30 days. Secret from env `JWT_SECRET` (generate on first run if missing).

### Profile

| Method | Path | Auth | Body / Params | Response |
|--------|------|------|---------------|----------|
| GET | `/api/profile` | Yes | — | `{ user }` (all fields except password_hash) |
| PUT | `/api/profile` | Yes | `{ name?, bio?, gender?, birth_date?, prefer_gender?, prefer_age_min?, prefer_age_max?, location?, photos? }` | `{ user }` |
| GET | `/api/profile/:userId` | Yes | — | `{ user }` (public fields only: name, bio, photos, streak_count, age derived from birth_date) |

### Streak

| Method | Path | Auth | Body / Params | Response |
|--------|------|------|---------------|----------|
| POST | `/api/streak/checkin` | Yes | — | `{ streak_count, last_weekly_checkin, freeze_used }` |
| GET | `/api/streak/status` | Yes | — | `{ streak_count, streak_start_date, last_weekly_checkin, checked_in_this_week, streak_freezes_remaining }` |

### Discovery

| Method | Path | Auth | Body / Params | Response |
|--------|------|------|---------------|----------|
| GET | `/api/discovery` | Yes | Query: `?limit=20` | `{ profiles: [...] }` (active-streak users, not yet swiped, filtered by preferences) |

Discovery logic (server-side):
1. Get the requesting user's preferences and their list of already-swiped user IDs.
2. Query for users where:
   - `streak_count >= 1` (checked in this week)
   - `id != currentUserId`
   - `id NOT IN (already_swiped_ids)`
   - Gender matches `prefer_gender` of the requesting user
   - The other user's `prefer_gender` includes the requesting user's gender
   - Age (derived from `birth_date`) is within `prefer_age_min..prefer_age_max` of requesting user
   - AND the requesting user's age is within the other user's `prefer_age_min..prefer_age_max`
3. Order by `streak_count DESC` (higher streaks first) then random shuffle within tiers.
4. Limit to requested count.

### Swipe

| Method | Path | Auth | Body / Params | Response |
|--------|------|------|---------------|----------|
| POST | `/api/swipe` | Yes | `{ swiped_id, direction }` | `{ match: null }` or `{ match: { id, user } }` |

If direction is `like` and the swiped user has already liked the swiper, a `matches` row is created and the response includes the match.

### Matches

| Method | Path | Auth | Body / Params | Response |
|--------|------|------|---------------|----------|
| GET | `/api/matches` | Yes | — | `{ matches: [{ id, user, last_message?, created_at }] }` |

Sorted by most recent message activity (matches with messages first, then by match creation date).

### Messages

| Method | Path | Auth | Body / Params | Response |
|--------|------|------|---------------|----------|
| GET | `/api/messages/:matchId` | Yes | Query: `?before=id` (cursor pagination) | `{ messages: [{ id, sender_id, text, created_at }] }` |
| POST | `/api/messages/:matchId` | Yes | `{ text }` | `{ message }` |

Authorization check: the requesting user must be one of the two users in the match.

### Premium

| Method | Path | Auth | Body / Params | Response |
|--------|------|------|---------------|----------|
| GET | `/api/premium/status` | Yes | — | `{ is_premium, streak_freezes_remaining }` |
| POST | `/api/premium/use-freeze` | Yes | — | `{ success, streak_freezes_remaining }` |

Using a freeze: decrements `streak_freezes_remaining` and marks the user as having checked in for the current week (sets `last_weekly_checkin` to today, preventing streak reset).

---

## 4. React Component Tree

```
App
├── AuthProvider (context: user, token, login, logout, loading)
│
├── <Routes>
│   ├── /login              → LoginPage
│   ├── /register           → RegisterPage
│   │
│   └── / (protected: requires auth)
│       └── MainLayout
│           ├── BottomNav (Discover | Matches | Profile)
│           │
│           ├── /discover   → DiscoverScreen
│           │   ├── CardStack
│           │   │   └── ProfileCard[] (swipeable)
│           │   │       ├── PhotoCarousel
│           │   │       ├── UserInfo (name, age, streak badge)
│           │   │       └── ActionButtons (like/pass)
│           │   ├── MatchOverlay (shown on mutual like)
│           │   └── EmptyState ("No more profiles")
│           │
│           ├── /matches    → MatchesScreen
│           │   ├── MatchList
│           │   │   └── MatchRow[] (avatar, name, last message preview)
│           │   └── EmptyState ("No matches yet")
│           │
│           ├── /chat/:id   → ChatScreen
│           │   ├── MessageList (scrollable, auto-scroll to bottom)
│           │   │   └── MessageBubble[] (sent vs received styling)
│           │   └── MessageInput (text input + send button)
│           │
│           └── /profile    → ProfileScreen
│               ├── ProfileView (photo, name, bio, streak stats)
│               ├── ProfileEdit (form: name, bio, photos, preferences)
│               ├── StreakCard (current streak, check-in button, freeze count)
│               └── PremiumCard (upgrade CTA, freeze usage button)
```

**Component notes:**

- **CardStack**: Uses touch/mouse drag to swipe cards left (pass) or right (like). Implemented with pointer events, no library needed. Cards are preloaded in batches of 20.
- **AuthProvider**: On mount, reads token from `localStorage`, validates it with `GET /api/profile`, and sets user state or redirects to login. Wraps the entire app.
- **Protected routes**: A `<ProtectedRoute>` wrapper that redirects to `/login` if no valid token.
- **BottomNav**: Fixed bottom bar with three icons (Discover, Matches, Profile). Highlights active route. Hidden on chat screen for more message space.

---

## 5. Streak Logic

### Definition of a "week"

A week runs **Monday 00:00 through Sunday 23:59** (server local time). This is computed from the current date — there is no "week number" stored, just dates.

### Check-in flow

`POST /api/streak/checkin`:

```
1. Get current Monday date (start of this ISO week).
2. If last_weekly_checkin is on or after this Monday:
   → Already checked in this week. Return current streak_count, no change.
3. If last_weekly_checkin is on or after (this Monday - 7 days):
   → Checked in last week. Increment streak_count by 1.
   → If streak_count was 0, set streak_start_date = today.
   → Set last_weekly_checkin = today.
4. If last_weekly_checkin is before (this Monday - 7 days):
   → Missed last week. Streak resets to 1.
   → Set streak_start_date = today.
   → Set last_weekly_checkin = today.
5. Save and return new streak_count.
```

### Streak reset (lazy evaluation)

The streak decays if no check-in occurred in the previous week. This is evaluated **lazily** — when the user next checks in or when their profile is fetched for discovery:

- On `GET /api/discovery`: when building the pool, compute each user's effective streak. If their `last_weekly_checkin` is before last Monday, their `streak_count` is treated as 0 for filtering purposes (they drop out of discovery).
- On `GET /api/streak/status`: compute effective streak the same way. If the streak has lapsed, return 0 (but don't persist the reset until the next check-in — this keeps the data honest for debugging).

**No background cron needed** — the lazy approach works because discovery queries already filter on `streak_count >= 1`, and the status endpoint computes on read. The only write happens at check-in time.

### Premium streak freeze

`POST /api/premium/use-freeze`:

1. User must have `is_premium = 1` and `streak_freezes_remaining > 0`.
2. Decrement `streak_freezes_remaining` by 1.
3. Set `last_weekly_checkin = today` (which marks the current week as "checked in").
4. The streak is preserved — the freeze acts as if the user checked in during the current week.

Freeze refill: Premium users get 1 freeze per calendar quarter. A separate check (lazy, at `GET /api/premium/status` time) compares the current quarter to a stored `last_freeze_refill_quarter` field. If the quarter has advanced, resets `streak_freezes_remaining` to 1 (or adds 1, capped at max 3).

### Discovery visibility rules

A user appears in discovery pools if and only if:
- Their **effective** streak is >= 1 (checked in during the current Mon-Sun week)
- They haven't already been swiped by the requesting user
- Mutual gender/age preferences align

---

## 6. Auth Flow

### Registration

```
Client                          Server
  │                               │
  │  POST /api/auth/register      │
  │  { email, password, ... }     │
  │ ─────────────────────────────>│
  │                               │  - Validate input
  │                               │  - Hash password (bcryptjs, 10 rounds)
  │                               │  - INSERT into users
  │                               │  - Generate JWT (jsonwebtoken)
  │                               │  - Return { token, user }
  │ <─────────────────────────────│
  │                               │
  │  Store token in localStorage  │
  │  Set Authorization header     │
```

### Login

```
Client                          Server
  │                               │
  │  POST /api/auth/login         │
  │  { email, password }          │
  │ ─────────────────────────────>│
  │                               │  - Look up user by email
  │                               │  - Compare password hash
  │                               │  - Generate JWT
  │                               │  - Return { token, user }
  │ <─────────────────────────────│
```

### Authenticated requests

```
Client                          Server
  │                               │
  │  GET /api/discovery           │
  │  Authorization: Bearer <jwt>  │
  │ ─────────────────────────────>│
  │                               │  - authMiddleware extracts & verifies JWT
  │                               │  - Decodes { userId, email }
  │                               │  - Attaches req.userId
  │                               │  - Route handler runs
  │ <─────────────────────────────│
```

### Token storage

- **Client**: `localStorage.setItem('streak_token', token)` after login/register.
- **AuthProvider**: On mount, reads `streak_token` and calls `GET /api/profile` to validate. If 401, clears token and redirects to `/login`.
- **API client**: A thin wrapper around `fetch` that reads token from localStorage and attaches the `Authorization` header automatically.

---

## Implementation Notes

### Memory budget

- **better-sqlite3**: ~5-10 MB for typical dataset. Use WAL mode, run `PRAGMA optimize` periodically.
- **Express**: minimal memory footprint (~20-30 MB baseline).
- **Vite dev server**: ~100-150 MB. Acceptable during development.
- **No heavy dependencies**: Avoid `knex`, `prisma`, `typeorm`. Use raw SQL via `better-sqlite3`'s prepared statements.

### Security

- **Password hashing**: `bcryptjs` (pure JS, no native compilation).
- **JWT secret**: Store in env `JWT_SECRET`. Generate with `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"` if not set.
- **SQL injection**: Use parameterized queries (`stmt.run(params)` in better-sqlite3). Never string-interpolate user input into SQL.
- **Input validation**: Minimal — validate email format, password length (≥8), required fields present. Don't add a validation library; write a small `validate.ts` helper.

### API error format

All errors return:
```json
{ "error": "Human-readable message" }
```

HTTP status codes: 200 (ok), 201 (created), 400 (bad request), 401 (unauthorized), 404 (not found), 409 (conflict, e.g. duplicate email), 500 (server error).

---

## Dev / Production split

| Concern | Dev | Production |
|---------|-----|------------|
| Frontend | Vite dev server on `:3000`, HMR | Static build served by Express |
| Backend | Express on `:3001` | Express on `:3000` |
| API proxy | Vite proxy `/api` → `:3001` | Express serves `/api` directly |
| DB | `streak.db` in project root | `streak.db` in project root |
| Publish | `cd site && bun run dev` + `cd server && bun run dev` | `cd server && bun run start` |

The Vite config for dev proxy:

```typescript
// site/vite.config.ts
export default defineConfig({
  server: {
    port: 3000,
    proxy: {
      '/api': 'http://localhost:3001'
    }
  }
});
```

The Express production setup serves the built React files:

```typescript
// In production:
app.use(express.static(path.join(__dirname, '../site/dist')));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../site/dist/index.html'));
});
```

---

**Document version**: 1.0  
**Last updated**: 2026-07-20  
**Ratified by**: Business plan v1 (2026-07-20)
