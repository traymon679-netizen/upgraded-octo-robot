# Streak — Dating with Consistency 🔥

A dating app where consistency is the currency. Users must engage at least once a week to maintain their "streak." Long streaks signal reliability — built-in filter against ghosters and app abandoners.

## How It Works

- **Weekly Streak**: Check in at least once a week to maintain your streak. Miss a week and it resets to 0.
- **Active-Only Pool**: Only users with an active streak appear in discovery. Every profile you see is from someone who showed up this week.
- **Automatic Check-in**: Just using the app (swiping, messaging, checking matches) counts as engagement. No explicit check-in required.
- **Premium**: $12/month unlocks streak filters, see exact streak lengths, streak freezes, and profile boosts.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React + TypeScript + Vite + Tailwind CSS v4 |
| Backend | Express + TypeScript |
| Database | SQLite (better-sqlite3) |
| Auth | JWT (jsonwebtoken + bcryptjs) |
| Payments | Stripe Connect |

## Getting Started

### Prerequisites
- Node.js ≥ 18
- npm

### Install & Run

```bash
# Install dependencies
cd site && npm install
cd ../server && npm install

# Development (two terminals)
cd server && npm run dev          # API on :3001
cd site && npm run dev            # Frontend on :3000 with HMR + proxy

# Production
cd site && npm run build          # Build React app
cd ../server && npm run start:prod # Serve everything on :3000
```

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | No | Create account |
| POST | `/api/auth/login` | No | Sign in |
| GET | `/api/profile` | Yes | Get own profile |
| PUT | `/api/profile` | Yes | Update profile |
| GET | `/api/profile/:id` | Yes | View another user |
| POST | `/api/streak/checkin` | Yes | Weekly check-in |
| GET | `/api/streak/status` | Yes | Streak details |
| GET | `/api/discovery` | Yes | Discovery pool (supports `?min_streak=N` for premium) |
| POST | `/api/swipe` | Yes | Like/pass a profile |
| GET | `/api/matches` | Yes | List matches |
| GET | `/api/messages/:matchId` | Yes | Read messages |
| POST | `/api/messages/:matchId` | Yes | Send message |
| GET | `/api/premium/status` | Yes | Premium status |
| POST | `/api/premium/upgrade` | Yes | Activate premium |
| POST | `/api/premium/use-freeze` | Yes | Use streak freeze |

## Project Structure

```
streak/
├── site/                  # React frontend (Vite)
│   ├── src/
│   │   ├── components/    # CardStack, ProfileCard, MatchOverlay, StreakCard, PremiumCard
│   │   ├── pages/         # LoginPage, RegisterPage, DiscoverScreen, MatchesScreen, ChatScreen, ProfileScreen
│   │   ├── hooks/         # useAuth
│   │   └── api.ts         # API fetch wrapper
│   └── package.json
├── server/                # Express backend
│   ├── src/
│   │   ├── routes/        # auth, profile, streak, discovery, matches, messages, premium
│   │   ├── middleware/     # auth, streakCheck
│   │   ├── db.ts          # SQLite connection + schema
│   │   ├── streak.ts      # Streak engine (lazy evaluation)
│   │   ├── validate.ts    # Input validation
│   │   └── index.ts       # Express entry + production static serving
│   └── package.json
├── streak.db              # SQLite database (gitignored)
├── architecture.md        # Full architecture spec
└── test_e2e.sh            # End-to-end test script
```

## Running Tests

```bash
bash test_e2e.sh
```

Tests the full flow: registration → check-in → discovery → swipe → match → messaging → premium upgrade.

## License

Private — all rights reserved.
