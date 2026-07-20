import { Router, Request, Response } from 'express';
import db from '../db';
import authMiddleware from '../middleware/auth';
import streakCheckMiddleware from '../middleware/streakCheck';
import { computeStreak, isCheckedInThisWeek, performCheckin, StreakUser } from '../streak';

const router = Router();

// POST /api/streak/checkin
router.post('/checkin', authMiddleware, streakCheckMiddleware, (req: Request, res: Response) => {
  try {
    const userId = req.userId!;
    const newStreakCount = performCheckin(userId);

    // Fetch updated user for last_weekly_checkin
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown> | undefined;
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json({
      streak_count: newStreakCount,
      last_weekly_checkin: user.last_weekly_checkin,
      freeze_used: false,
    });
  } catch (err) {
    console.error('POST /streak/checkin error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/streak/status (read-only — does not trigger a check-in)
router.get('/status', authMiddleware, (req: Request, res: Response) => {
  try {
    const userId = req.userId!;
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown> | undefined;
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const streakUser: StreakUser = {
      streak_count: user.streak_count as number,
      streak_start_date: user.streak_start_date as string | null,
      last_weekly_checkin: user.last_weekly_checkin as string | null,
    };

    const effective = computeStreak(streakUser);
    const checkedIn = isCheckedInThisWeek(streakUser);

    res.json({
      streak_count: effective.streak_count,
      streak_start_date: user.streak_start_date,
      last_weekly_checkin: user.last_weekly_checkin,
      checked_in_this_week: checkedIn,
      streak_freezes_remaining: user.streak_freezes_remaining,
    });
  } catch (err) {
    console.error('GET /streak/status error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
