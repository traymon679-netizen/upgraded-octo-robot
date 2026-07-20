import { Router, Request, Response } from 'express';
import db from '../db';
import authMiddleware from '../middleware/auth';
import streakCheckMiddleware from '../middleware/streakCheck';
import { getMonday } from '../streak';

const router = Router();

// All routes require auth + streak check
router.use(authMiddleware);
router.use(streakCheckMiddleware);

// GET /api/discovery — return eligible profiles
router.get('/discovery', (req: Request, res: Response) => {
  try {
    const currentUserId = req.userId!;
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 100);
    const minStreak = parseInt(req.query.min_streak as string) || 0;

    // Fetch current user's preferences + premium status
    const me = db
      .prepare(
        `SELECT gender, prefer_gender, prefer_age_min, prefer_age_max, is_premium,
                CAST(strftime('%Y.%m%d', 'now') - strftime('%Y.%m%d', birth_date) AS INTEGER) AS age
         FROM users WHERE id = ?`
      )
      .get(currentUserId) as {
      gender: string;
      prefer_gender: string;
      prefer_age_min: number;
      prefer_age_max: number;
      age: number;
      is_premium: number;
    } | undefined;

    if (!me) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const {
      gender: myGender,
      prefer_gender: myPreferGender,
      prefer_age_min: myPreferAgeMin,
      prefer_age_max: myPreferAgeMax,
      age: myAge,
      is_premium: isPremium,
    } = me;

    // Streak filter: only premium users may use min_streak > 0
    if (minStreak > 0 && isPremium !== 1) {
      res.status(403).json({ error: 'Premium feature — upgrade to filter by streak' });
      return;
    }

    // Get list of user IDs the current user has already swiped on
    const alreadySwiped = db
      .prepare('SELECT swiped_id FROM swipes WHERE swiper_id = ?')
      .all(currentUserId) as { swiped_id: number }[];

    const swipedIds = alreadySwiped.map((row) => row.swiped_id);

    // Today's Monday (start of current ISO week)
    const mondayDate = getMonday();

    // Build the discovery query
    const params: unknown[] = [currentUserId, mondayDate];

    // Exclude already-swiped users
    let notInClause = '';
    if (swipedIds.length > 0) {
      const placeholders = swipedIds.map(() => '?').join(',');
      notInClause = `AND id NOT IN (${placeholders})`;
      params.push(...swipedIds);
    }

    // Streak filter clause
    let streakFilterClause = '';
    if (minStreak > 0 && isPremium === 1) {
      streakFilterClause = 'AND streak_count >= ?';
      params.push(minStreak);
    }

    const sql = `
      SELECT id, name, bio, gender, location, photos, streak_count,
        CAST(strftime('%Y.%m%d', 'now') - strftime('%Y.%m%d', birth_date) AS INTEGER) AS age
      FROM users
      WHERE id != ?
        AND last_weekly_checkin >= ?
        ${notInClause}
        ${streakFilterClause}
        -- Current user's gender preference matches target's gender
        AND (? = 'all' OR gender = ?)
        -- Target's gender preference matches current user's gender
        AND (prefer_gender = 'all' OR prefer_gender = ?)
        -- Target's age is within current user's preferred range
        AND CAST(strftime('%Y.%m%d', 'now') - strftime('%Y.%m%d', birth_date) AS INTEGER) BETWEEN ? AND ?
        -- Current user's age is within target's preferred range
        AND ? BETWEEN prefer_age_min AND prefer_age_max
      ORDER BY streak_count DESC, RANDOM()
      LIMIT ?
    `;

    params.push(
      myPreferGender,  // ? = 'all' OR gender = ?
      myPreferGender,
      myGender,        // prefer_gender = 'all' OR prefer_gender = ?
      myPreferAgeMin,  // age BETWEEN
      myPreferAgeMax,
      myAge,           // myAge BETWEEN target's range
      limit
    );

    const profiles = db.prepare(sql).all(...params);

    res.json({ profiles });
  } catch (err) {
    console.error('GET /discovery error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/swipe — record a swipe and check for match
router.post('/swipe', (req: Request, res: Response) => {
  try {
    const currentUserId = req.userId!;
    const { swiped_id, direction } = req.body;

    // Validate swiped_id
    if (typeof swiped_id !== 'number' || !Number.isInteger(swiped_id)) {
      res.status(400).json({ error: 'swiped_id must be an integer' });
      return;
    }

    // Validate direction
    if (direction !== 'like' && direction !== 'pass') {
      res.status(400).json({ error: 'direction must be "like" or "pass"' });
      return;
    }

    // Can't swipe yourself
    if (swiped_id === currentUserId) {
      res.status(400).json({ error: 'Cannot swipe on yourself' });
      return;
    }

    // Verify swiped_id exists
    const targetUser = db
      .prepare('SELECT id, name, bio, gender, location, photos, streak_count, birth_date FROM users WHERE id = ?')
      .get(swiped_id) as Record<string, unknown> | undefined;

    if (!targetUser) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    // Insert the swipe
    try {
      db.prepare(
        'INSERT INTO swipes (swiper_id, swiped_id, direction) VALUES (?, ?, ?)'
      ).run(currentUserId, swiped_id, direction);
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('UNIQUE')) {
        res.status(409).json({ error: 'Already swiped on this user' });
        return;
      }
      throw err;
    }

    // If not a 'like', no match possible
    if (direction !== 'like') {
      res.json({ match: null });
      return;
    }

    // Check if the other user has already liked the current user (mutual like)
    const mutualLike = db
      .prepare(
        'SELECT id FROM swipes WHERE swiper_id = ? AND swiped_id = ? AND direction = ?'
      )
      .get(swiped_id, currentUserId, 'like') as { id: number } | undefined;

    if (!mutualLike) {
      res.json({ match: null });
      return;
    }

    // Mutual like — create a match
    const user1Id = Math.min(currentUserId, swiped_id);
    const user2Id = Math.max(currentUserId, swiped_id);

    try {
      const result = db
        .prepare('INSERT INTO matches (user1_id, user2_id) VALUES (?, ?)')
        .run(user1Id, user2Id);

      const matchId = Number(result.lastInsertRowid);

      // Build public profile of matched user
      const age = targetUser.birth_date
        ? Math.floor(
            (Date.now() - new Date(targetUser.birth_date as string).getTime()) /
              (365.25 * 24 * 60 * 60 * 1000)
          )
        : 0;

      const matchUser = {
        id: targetUser.id,
        name: targetUser.name,
        bio: targetUser.bio,
        age,
        gender: targetUser.gender,
        location: targetUser.location,
        photos: targetUser.photos,
        streak_count: targetUser.streak_count,
      };

      res.status(201).json({ match: { id: matchId, user: matchUser } });
    } catch (err: unknown) {
      // If match already exists (UNIQUE constraint), just return it
      if (err instanceof Error && err.message.includes('UNIQUE')) {
        const existingMatch = db
          .prepare(
            'SELECT id FROM matches WHERE user1_id = ? AND user2_id = ?'
          )
          .get(user1Id, user2Id) as { id: number } | undefined;

        if (existingMatch) {
          const age = targetUser.birth_date
            ? Math.floor(
                (Date.now() - new Date(targetUser.birth_date as string).getTime()) /
                  (365.25 * 24 * 60 * 60 * 1000)
              )
            : 0;

          const matchUser = {
            id: targetUser.id,
            name: targetUser.name,
            bio: targetUser.bio,
            age,
            gender: targetUser.gender,
            location: targetUser.location,
            photos: targetUser.photos,
            streak_count: targetUser.streak_count,
          };

          res.json({ match: { id: existingMatch.id, user: matchUser } });
          return;
        }
      }
      throw err;
    }
  } catch (err) {
    console.error('POST /swipe error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
