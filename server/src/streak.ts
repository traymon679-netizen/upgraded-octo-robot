import db from './db';

/**
 * Get the Monday (00:00) of the ISO week containing the given date.
 * Returns an ISO date string 'YYYY-MM-DD'.
 *
 * ISO weeks start on Monday. getDay() returns 0=Sun, 1=Mon, ..., 6=Sat.
 */
export function getMonday(date: Date = new Date()): string {
  const d = new Date(date);
  const day = d.getDay(); // 0 = Sunday, 1 = Monday, ...
  const diff = day === 0 ? -6 : 1 - day; // Monday offset
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d.toISOString().slice(0, 10);
}

/**
 * Get today's date as an ISO string 'YYYY-MM-DD'.
 */
function getToday(): string {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

export interface StreakUser {
  streak_count: number;
  streak_start_date: string | null;
  last_weekly_checkin: string | null;
}

export interface EffectiveStreak {
  streak_count: number;
  active: boolean;
}

/**
 * Compute the effective streak for a user using lazy evaluation.
 *
 * A user is "active" (streak >= 1) if their last_weekly_checkin is on or
 * after the Monday of this week. If it's on or after last Monday but
 * before this Monday, their stored streak_count is valid. If it's before
 * last Monday, the streak has lapsed (effective count = 0).
 */
export function computeStreak(user: StreakUser): EffectiveStreak {
  const today = getMonday(); // this Monday

  if (!user.last_weekly_checkin) {
    return { streak_count: 0, active: false };
  }

  // Checked in this week (on or after this Monday)
  if (user.last_weekly_checkin >= today) {
    return { streak_count: user.streak_count, active: user.streak_count >= 1 };
  }

  // Compute last Monday
  const d = new Date();
  d.setDate(d.getDate() - 7);
  const lastMonday = getMonday(d);

  // Checked in last week (on or after last Monday)
  if (user.last_weekly_checkin >= lastMonday) {
    return { streak_count: user.streak_count, active: user.streak_count >= 1 };
  }

  // Streak has lapsed
  return { streak_count: 0, active: false };
}

/**
 * Returns true if the user has checked in during the current Mon-Sun week.
 */
export function isCheckedInThisWeek(user: StreakUser): boolean {
  if (!user.last_weekly_checkin) return false;
  const thisMonday = getMonday();
  return user.last_weekly_checkin >= thisMonday;
}

/**
 * Perform a weekly check-in for the given user.
 *
 * Logic:
 * 1. If already checked in this week → no-op, return current streak_count
 * 2. If checked in last week → increment streak_count
 * 3. If missed last week (or first check-in) → reset to 1
 *
 * Returns the new streak_count.
 */
export function performCheckin(userId: number): number {
  const user = db
    .prepare(
      'SELECT id, streak_count, streak_start_date, last_weekly_checkin FROM users WHERE id = ?'
    )
    .get(userId) as StreakUser | undefined;

  if (!user) {
    throw new Error('User not found');
  }

  const thisMonday = getMonday();
  const today = getToday();

  // Already checked in this week — idempotent, no DB write
  if (user.last_weekly_checkin && user.last_weekly_checkin >= thisMonday) {
    return user.streak_count;
  }

  // Compute last Monday
  const d = new Date();
  d.setDate(d.getDate() - 7);
  const lastMonday = getMonday(d);

  let newStreakCount: number;
  let newStreakStartDate: string | null;

  if (user.last_weekly_checkin && user.last_weekly_checkin >= lastMonday) {
    // Checked in last week — increment
    newStreakCount = user.streak_count + 1;
    newStreakStartDate = user.streak_start_date;
    if (newStreakCount === 1) {
      // Shouldn't happen (was 0 and checked in last week?), but handle it
      newStreakStartDate = today;
    }
  } else {
    // Missed last week or first check-in — reset to 1
    newStreakCount = 1;
    newStreakStartDate = today;
  }

  db.prepare(
    `UPDATE users SET streak_count = ?, streak_start_date = ?, last_weekly_checkin = ? WHERE id = ?`
  ).run(newStreakCount, newStreakStartDate, today, userId);

  return newStreakCount;
}
