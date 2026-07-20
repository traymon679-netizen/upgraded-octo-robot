import { Router, Request, Response } from 'express';
import db from '../db';
import authMiddleware from '../middleware/auth';
import streakCheckMiddleware from '../middleware/streakCheck';

const router = Router();

/** Return the current calendar quarter as e.g. "2026-Q3" */
function getCurrentQuarter(): string {
  const now = new Date();
  const year = now.getFullYear();
  const quarter = Math.floor(now.getMonth() / 3) + 1;
  return `${year}-Q${quarter}`;
}

/** Return today's date as ISO string "YYYY-MM-DD" */
function getToday(): string {
  return new Date().toISOString().slice(0, 10);
}

// GET /api/premium/status
router.get('/status', authMiddleware, streakCheckMiddleware, (req: Request, res: Response) => {
  try {
    const userId = req.userId!;
    const user = db.prepare('SELECT is_premium, streak_freezes_remaining, last_freeze_refill_quarter FROM users WHERE id = ?').get(userId) as {
      is_premium: number;
      streak_freezes_remaining: number;
      last_freeze_refill_quarter: string | null;
    } | undefined;

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const isPremium = user.is_premium === 1;
    let freezesRemaining = user.streak_freezes_remaining;
    const currentQuarter = getCurrentQuarter();

    // Quarter refill: if premium and quarter has advanced, grant 1 freeze (max 3)
    if (isPremium && user.last_freeze_refill_quarter !== currentQuarter) {
      freezesRemaining = Math.min(freezesRemaining + 1, 3);
      db.prepare(
        'UPDATE users SET streak_freezes_remaining = ?, last_freeze_refill_quarter = ? WHERE id = ?'
      ).run(freezesRemaining, currentQuarter, userId);
    }

    res.json({
      is_premium: isPremium,
      streak_freezes_remaining: freezesRemaining,
    });
  } catch (err) {
    console.error('GET /premium/status error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/premium/use-freeze
router.post('/use-freeze', authMiddleware, streakCheckMiddleware, (req: Request, res: Response) => {
  try {
    const userId = req.userId!;
    const user = db.prepare(
      'SELECT is_premium, streak_freezes_remaining, last_weekly_checkin FROM users WHERE id = ?'
    ).get(userId) as {
      is_premium: number;
      streak_freezes_remaining: number;
      last_weekly_checkin: string | null;
    } | undefined;

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    if (user.is_premium !== 1) {
      res.status(400).json({ error: 'Premium subscription required to use streak freezes' });
      return;
    }

    if (user.streak_freezes_remaining <= 0) {
      res.status(400).json({ error: 'No streak freezes remaining' });
      return;
    }

    const today = getToday();
    const newFreezes = user.streak_freezes_remaining - 1;

    db.prepare(
      'UPDATE users SET streak_freezes_remaining = ?, last_weekly_checkin = ? WHERE id = ?'
    ).run(newFreezes, today, userId);

    res.json({
      success: true,
      streak_freezes_remaining: newFreezes,
      last_weekly_checkin: today,
    });
  } catch (err) {
    console.error('POST /premium/use-freeze error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/premium/upgrade
router.post('/upgrade', authMiddleware, streakCheckMiddleware, (req: Request, res: Response) => {
  try {
    const userId = req.userId!;
    const user = db.prepare('SELECT is_premium FROM users WHERE id = ?').get(userId) as {
      is_premium: number;
    } | undefined;

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const currentQuarter = getCurrentQuarter();

    db.prepare(
      'UPDATE users SET is_premium = 1, streak_freezes_remaining = 1, last_freeze_refill_quarter = ? WHERE id = ?'
    ).run(currentQuarter, userId);

    res.json({
      is_premium: true,
      streak_freezes_remaining: 1,
    });
  } catch (err) {
    console.error('POST /premium/upgrade error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
