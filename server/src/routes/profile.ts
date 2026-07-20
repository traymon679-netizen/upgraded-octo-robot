import { Router, Request, Response } from 'express';
import db from '../db';
import authMiddleware from '../middleware/auth';
import streakCheckMiddleware from '../middleware/streakCheck';

const router = Router();

/**
 * Return a user object with password_hash stripped out.
 */
function stripPassword(user: Record<string, unknown>) {
  const { password_hash, ...safe } = user;
  return safe;
}

/**
 * Compute age from a YYYY-MM-DD birth_date string.
 */
function computeAge(birthDate: string): number {
  const today = new Date();
  const birth = new Date(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

// All routes require auth + streak check
router.use(authMiddleware);
router.use(streakCheckMiddleware);

// GET /api/profile — return current user
router.get('/', (req: Request, res: Response) => {
  try {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as Record<string, unknown> | undefined;
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user: stripPassword(user) });
  } catch (err) {
    console.error('GET /profile error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/profile — partial update
router.put('/', (req: Request, res: Response) => {
  try {
    const allowedFields = [
      'name',
      'bio',
      'gender',
      'birth_date',
      'prefer_gender',
      'prefer_age_min',
      'prefer_age_max',
      'location',
      'photos',
    ];

    // Validate gender if provided
    const validGenders = ['male', 'female', 'non-binary', 'other', 'all'];
    if (req.body.gender !== undefined && !validGenders.includes(req.body.gender)) {
      res.status(400).json({ error: 'Invalid gender' });
      return;
    }
    if (req.body.prefer_gender !== undefined && !validGenders.includes(req.body.prefer_gender)) {
      res.status(400).json({ error: 'Invalid prefer_gender' });
      return;
    }

    // Validate birth_date format if provided
    if (req.body.birth_date !== undefined) {
      const dateRe = /^\d{4}-\d{2}-\d{2}$/;
      if (typeof req.body.birth_date !== 'string' || !dateRe.test(req.body.birth_date)) {
        res.status(400).json({ error: 'birth_date must be in YYYY-MM-DD format' });
        return;
      }
    }

    // Collect only provided allowed fields
    const updates: string[] = [];
    const values: unknown[] = [];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates.push(`${field} = ?`);
        // JSON-stringify arrays/objects for the photos field
        if (field === 'photos' && typeof req.body.photos === 'object') {
          values.push(JSON.stringify(req.body.photos));
        } else {
          values.push(req.body[field]);
        }
      }
    }

    if (updates.length === 0) {
      res.status(400).json({ error: 'No valid fields to update' });
      return;
    }

    values.push(req.userId);
    const sql = `UPDATE users SET ${updates.join(', ')} WHERE id = ?`;
    db.prepare(sql).run(...values);

    // Return updated user
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as Record<string, unknown> | undefined;
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user: stripPassword(user) });
  } catch (err) {
    console.error('PUT /profile error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/profile/:userId — public profile
router.get('/:userId', (req: Request, res: Response) => {
  try {
    const userId = parseInt(req.params.userId, 10);
    if (isNaN(userId)) {
      res.status(400).json({ error: 'Invalid user ID' });
      return;
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown> | undefined;
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const age = computeAge(user.birth_date as string);

    res.json({
      user: {
        name: user.name,
        bio: user.bio,
        photos: user.photos,
        streak_count: user.streak_count,
        location: user.location,
        age,
      },
    });
  } catch (err) {
    console.error('GET /profile/:userId error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
