#!/usr/bin/env bash
set -euo pipefail

BASE="http://127.0.0.1:3001"
DB_PATH="/home/team/shared/streak.db"
PASS=0
FAIL=0

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m'

pass() { echo -e "${GREEN}PASS${NC}: $1"; PASS=$((PASS+1)); }
fail() { echo -e "${RED}FAIL${NC}: $1"; FAIL=$((FAIL+1)); }

assert_eq() {
  local label="$1" expected="$2" actual="$3"
  if [ "$actual" = "$expected" ]; then
    pass "$label"
  else
    fail "$label — expected '$expected', got '$actual'"
  fi
}

assert_ok() {
  local label="$1" http_code="$2"
  if [ "$http_code" -ge 200 ] && [ "$http_code" -lt 300 ]; then
    pass "$label (HTTP $http_code)"
  else
    fail "$label — HTTP $http_code"
  fi
}

assert_not_null() {
  local label="$1" value="$2"
  if [ "$value" != "null" ] && [ -n "$value" ]; then
    pass "$label"
  else
    fail "$label — got null/empty"
  fi
}

# ── Cleanup ──
cleanup() {
  echo ""
  echo "── Cleaning up ──"
  kill "$SERVER_PID" 2>/dev/null || true
  wait "$SERVER_PID" 2>/dev/null || true
  echo "Server stopped."
}
trap cleanup EXIT

# ── Start server ──
echo "── Starting server ──"

# Remove old DB so we start fresh
rm -f "$DB_PATH" "$DB_PATH-wal" "$DB_PATH-shm"

cd /home/team/shared/server
PORT=3001 npx tsx src/index.ts &
SERVER_PID=$!

# Wait for server to be ready
for i in $(seq 1 20); do
  if curl -s "$BASE/api/health" > /dev/null 2>&1; then
    echo "Server is up (PID $SERVER_PID)"
    break
  fi
  if [ "$i" -eq 20 ]; then
    fail "Server failed to start"
    exit 1
  fi
  sleep 0.5
done

echo ""
echo "═══ E2E Tests ═══"
echo ""

# ── 1. Register users ──
echo "── 1. Registration ──"

# Alice: female, 28
ALICE_RESP=$(curl -s -w '\n%{http_code}' -X POST "$BASE/api/auth/register" \
  -H 'Content-Type: application/json' \
  -d '{"email":"alice@test.com","password":"password123","name":"Alice","gender":"female","birth_date":"1998-05-15"}')
ALICE_CODE=$(echo "$ALICE_RESP" | tail -1)
ALICE_BODY=$(echo "$ALICE_RESP" | sed '$d')
ALICE_TOKEN=$(echo "$ALICE_BODY" | grep -o '"token":"[^"]*"' | head -1 | cut -d'"' -f4)
ALICE_ID=$(echo "$ALICE_BODY" | grep -o '"id":[0-9]*' | head -1 | cut -d: -f2)

assert_ok "Alice registered" "$ALICE_CODE"
assert_not_null "Alice has token" "$ALICE_TOKEN"

# Bob: male, 30
BOB_RESP=$(curl -s -w '\n%{http_code}' -X POST "$BASE/api/auth/register" \
  -H 'Content-Type: application/json' \
  -d '{"email":"bob@test.com","password":"password123","name":"Bob","gender":"male","birth_date":"1996-08-20"}')
BOB_CODE=$(echo "$BOB_RESP" | tail -1)
BOB_BODY=$(echo "$BOB_RESP" | sed '$d')
BOB_TOKEN=$(echo "$BOB_BODY" | grep -o '"token":"[^"]*"' | head -1 | cut -d'"' -f4)
BOB_ID=$(echo "$BOB_BODY" | grep -o '"id":[0-9]*' | head -1 | cut -d: -f2)

assert_ok "Bob registered" "$BOB_CODE"
assert_not_null "Bob has token" "$BOB_TOKEN"

# Carol: female, 25 (just to have a 3rd user)
CAROL_RESP=$(curl -s -w '\n%{http_code}' -X POST "$BASE/api/auth/register" \
  -H 'Content-Type: application/json' \
  -d '{"email":"carol@test.com","password":"password123","name":"Carol","gender":"female","birth_date":"2001-03-10"}')
CAROL_CODE=$(echo "$CAROL_RESP" | tail -1)
CAROL_BODY=$(echo "$CAROL_RESP" | sed '$d')
CAROL_TOKEN=$(echo "$CAROL_BODY" | grep -o '"token":"[^"]*"' | head -1 | cut -d'"' -f4)

assert_ok "Carol registered" "$CAROL_CODE"
assert_not_null "Carol has token" "$CAROL_TOKEN"

echo ""

# ── 2. Check in + Set preferences ──
echo "── 2. Check-in & Preferences ──"

# Alice checks in
ALICE_CHECKIN_CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/streak/checkin" \
  -H "Authorization: Bearer $ALICE_TOKEN")
assert_ok "Alice check-in" "$ALICE_CHECKIN_CODE"

# Alice sets preferences: interested in males, age 25-40
ALICE_PREF_CODE=$(curl -s -o /dev/null -w '%{http_code}' -X PUT "$BASE/api/profile" \
  -H "Authorization: Bearer $ALICE_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"prefer_gender":"male","prefer_age_min":25,"prefer_age_max":40}')
assert_ok "Alice set preferences" "$ALICE_PREF_CODE"

# Bob checks in
BOB_CHECKIN_CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/streak/checkin" \
  -H "Authorization: Bearer $BOB_TOKEN")
assert_ok "Bob check-in" "$BOB_CHECKIN_CODE"

# Bob sets preferences: interested in females, age 22-35
BOB_PREF_CODE=$(curl -s -o /dev/null -w '%{http_code}' -X PUT "$BASE/api/profile" \
  -H "Authorization: Bearer $BOB_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"prefer_gender":"female","prefer_age_min":22,"prefer_age_max":35}')
assert_ok "Bob set preferences" "$BOB_PREF_CODE"

echo ""

# ── 3. Discovery ──
echo "── 3. Discovery ──"

# Alice should discover Bob (and maybe Carol if preferences allow, but Carol prefers default 'all' so she won't show for Alice who prefers 'male')
ALICE_DISC=$(curl -s "$BASE/api/discovery?limit=20" -H "Authorization: Bearer $ALICE_TOKEN")
ALICE_DISC_COUNT=$(echo "$ALICE_DISC" | grep -o '"id":[0-9]*' | wc -l)
echo "Alice sees $ALICE_DISC_COUNT profile(s) in discovery"

# Alice should see Bob
ALICE_SEES_BOB=$(echo "$ALICE_DISC" | grep -c "\"id\":$BOB_ID" || true)
if [ "$ALICE_SEES_BOB" -ge 1 ]; then
  pass "Alice discovers Bob"
else
  fail "Alice discovers Bob — Bob not in discovery"
fi

# Bob should discover Alice
BOB_DISC=$(curl -s "$BASE/api/discovery?limit=20" -H "Authorization: Bearer $BOB_TOKEN")
BOB_SEES_ALICE=$(echo "$BOB_DISC" | grep -c "\"id\":$ALICE_ID" || true)
if [ "$BOB_SEES_ALICE" -ge 1 ]; then
  pass "Bob discovers Alice"
else
  fail "Bob discovers Alice — Alice not in discovery"
fi

echo ""

# ── 4. Swiping ──
echo "── 4. Swiping ──"

# Alice swipes right on Bob → expect match:null (Bob hasn't swiped yet)
ALICE_SWIPE_RESP=$(curl -s -X POST "$BASE/api/swipe" \
  -H "Authorization: Bearer $ALICE_TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"swiped_id\":$BOB_ID,\"direction\":\"like\"}")
ALICE_MATCH=$(echo "$ALICE_SWIPE_RESP" | grep -o '"match":null' || echo "")
if [ -n "$ALICE_MATCH" ]; then
  pass "Alice swipes right on Bob → match:null (Bob hasn't swiped yet)"
else
  fail "Alice swipes right on Bob → expected match:null"
fi

# Bob swipes right on Alice → expect match created
BOB_SWIPE_RESP=$(curl -s -X POST "$BASE/api/swipe" \
  -H "Authorization: Bearer $BOB_TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"swiped_id\":$ALICE_ID,\"direction\":\"like\"}")
MATCH_CREATED=$(echo "$BOB_SWIPE_RESP" | grep -o '"match":{"id":[0-9]*' || echo "")
MATCH_ID=$(echo "$BOB_SWIPE_RESP" | grep -o '"match":{"id":[0-9]*' | grep -o '[0-9]*' || echo "")
if [ -n "$MATCH_CREATED" ]; then
  pass "Bob swipes right on Alice → match created (id=$MATCH_ID)"
else
  fail "Bob swipes right on Alice → expected match created"
fi

echo ""

# ── 5. Check matches ──
echo "── 5. Matches ──"

# Alice checks matches
ALICE_MATCHES=$(curl -s "$BASE/api/matches" -H "Authorization: Bearer $ALICE_TOKEN")
ALICE_MATCH_BOB=$(echo "$ALICE_MATCHES" | grep -c "\"id\":$BOB_ID" || true)
if [ "$ALICE_MATCH_BOB" -ge 1 ]; then
  pass "Alice sees Bob in her matches"
else
  fail "Alice sees Bob in matches — Bob not found"
fi

# Bob checks matches
BOB_MATCHES=$(curl -s "$BASE/api/matches" -H "Authorization: Bearer $BOB_TOKEN")
BOB_MATCH_ALICE=$(echo "$BOB_MATCHES" | grep -c "\"id\":$ALICE_ID" || true)
if [ "$BOB_MATCH_ALICE" -ge 1 ]; then
  pass "Bob sees Alice in his matches"
else
  fail "Bob sees Alice in matches — Alice not found"
fi

echo ""

# ── 6. Messages ──
echo "── 6. Messages ──"

if [ -z "$MATCH_ID" ]; then
  fail "Cannot test messages — no match_id"
else
  # Alice sends a message
  ALICE_MSG_CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/messages/$MATCH_ID" \
    -H "Authorization: Bearer $ALICE_TOKEN" \
    -H 'Content-Type: application/json' \
    -d '{"text":"Hey Bob! Great to match with you 😊"}')
  assert_ok "Alice sends message" "$ALICE_MSG_CODE"

  # Bob reads messages
  BOB_MSGS=$(curl -s "$BASE/api/messages/$MATCH_ID" -H "Authorization: Bearer $BOB_TOKEN")
  BOB_SEES_ALICE_MSG=$(echo "$BOB_MSGS" | grep -c "Hey Bob" || true)
  if [ "$BOB_SEES_ALICE_MSG" -ge 1 ]; then
    pass "Bob reads Alice's message"
  else
    fail "Bob reads Alice's message — not found"
  fi

  # Bob replies
  BOB_REPLY_CODE=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/messages/$MATCH_ID" \
    -H "Authorization: Bearer $BOB_TOKEN" \
    -H 'Content-Type: application/json' \
    -d '{"text":"Hey Alice! Likewise 🎉"}')
  assert_ok "Bob replies" "$BOB_REPLY_CODE"

  # Alice reads the reply
  ALICE_MSGS=$(curl -s "$BASE/api/messages/$MATCH_ID" -H "Authorization: Bearer $ALICE_TOKEN")
  ALICE_SEES_BOB_MSG=$(echo "$ALICE_MSGS" | grep -c "Likewise" || true)
  if [ "$ALICE_SEES_BOB_MSG" -ge 1 ]; then
    pass "Alice reads Bob's reply"
  else
    fail "Alice reads Bob's reply — not found"
  fi
fi

echo ""

# ── 7. Premium ──
echo "── 7. Premium ──"

# Upgrade Alice to premium
ALICE_UPGRADE_RESP=$(curl -s -X POST "$BASE/api/premium/upgrade" \
  -H "Authorization: Bearer $ALICE_TOKEN")
ALICE_IS_PREMIUM=$(echo "$ALICE_UPGRADE_RESP" | grep -o '"is_premium":true' || echo "")
ALICE_FREEZES=$(echo "$ALICE_UPGRADE_RESP" | grep -o '"streak_freezes_remaining":[0-9]*' | grep -o '[0-9]*' || echo "")
if [ -n "$ALICE_IS_PREMIUM" ]; then
  pass "Alice upgraded to premium (freezes=$ALICE_FREEZES)"
else
  fail "Alice upgrade to premium"
fi

# Alice uses a streak freeze
ALICE_FREEZE_RESP=$(curl -s -X POST "$BASE/api/premium/use-freeze" \
  -H "Authorization: Bearer $ALICE_TOKEN")
ALICE_FREEZE_OK=$(echo "$ALICE_FREEZE_RESP" | grep -o '"success":true' || echo "")
ALICE_FREEZES_AFTER=$(echo "$ALICE_FREEZE_RESP" | grep -o '"streak_freezes_remaining":[0-9]*' | grep -o '[0-9]*' || echo "")
if [ -n "$ALICE_FREEZE_OK" ]; then
  pass "Alice used streak freeze (remaining=$ALICE_FREEZES_AFTER)"
else
  fail "Alice use streak freeze"
fi

echo ""
echo "═══ Results ═══"
echo -e "${GREEN}$PASS passed${NC}, ${RED}$FAIL failed${NC}"

if [ "$FAIL" -gt 0 ]; then
  exit 1
fi
