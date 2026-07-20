import { Router, Request, Response } from 'express';
import db from '../db';
import authMiddleware from '../middleware/auth';
import streakCheckMiddleware from '../middleware/streakCheck';

const router = Router();

/**
 * Check if a user is a participant in a given match.
 * Returns true if the match exists and the userId is one of user1_id / user2_id.
 */
export function isMatchParticipant(matchId: number, userId: number): boolean {
  const match = db
    .prepare('SELECT id FROM matches WHERE id = ? AND (user1_id = ? OR user2_id = ?)')
    .get(matchId, userId, userId) as { id: number } | undefined;
  return !!match;
}

// All routes require auth + streak check
router.use(authMiddleware);
router.use(streakCheckMiddleware);

// GET /api/matches — list current user's matches with last message preview
router.get('/', (req: Request, res: Response) => {
  try {
    const currentUserId = req.userId!;

    interface MatchRow {
      id: number;
      match_created_at: string;
      other_user_id: number;
      other_user_name: string;
      other_user_photos: string;
      other_user_streak: number;
      last_message_text: string | null;
      last_message_created_at: string | null;
    }

    // Query: for each match involving current user, get the other user's profile
    // and the most recent message (via correlated subquery).
    // Sort: matches with messages first (by most recent message DESC), then by match created_at DESC.
    const rows = db
      .prepare(
        `SELECT
          m.id,
          m.created_at AS match_created_at,
          CASE WHEN m.user1_id = ? THEN m.user2_id ELSE m.user1_id END AS other_user_id,
          CASE WHEN m.user1_id = ? THEN u2.name      ELSE u1.name      END AS other_user_name,
          CASE WHEN m.user1_id = ? THEN u2.photos     ELSE u1.photos    END AS other_user_photos,
          CASE WHEN m.user1_id = ? THEN u2.streak_count ELSE u1.streak_count END AS other_user_streak,
          last_msg.text      AS last_message_text,
          last_msg.created_at AS last_message_created_at
        FROM matches m
        JOIN users u1 ON m.user1_id = u1.id
        JOIN users u2 ON m.user2_id = u2.id
        LEFT JOIN messages last_msg ON last_msg.id = (
          SELECT msg.id FROM messages msg
          WHERE msg.match_id = m.id
          ORDER BY msg.created_at DESC
          LIMIT 1
        )
        WHERE m.user1_id = ? OR m.user2_id = ?
        ORDER BY last_msg.created_at DESC, m.created_at DESC`
      )
      .all(
        currentUserId, // for user1_id = ? check in CASE
        currentUserId, // for user1_id = ? check in CASE (name)
        currentUserId, // for user1_id = ? check in CASE (photos)
        currentUserId, // for user1_id = ? check in CASE (streak)
        currentUserId, // for WHERE user1_id = ?
        currentUserId  // for WHERE user2_id = ?
      ) as MatchRow[];

    const matches = rows.map((row) => ({
      id: row.id,
      user: {
        id: row.other_user_id,
        name: row.other_user_name,
        photos: JSON.parse(row.other_user_photos || '[]'),
        streak_count: row.other_user_streak,
      },
      last_message: row.last_message_text
        ? { text: row.last_message_text, created_at: row.last_message_created_at }
        : null,
      created_at: row.match_created_at,
    }));

    res.json({ matches });
  } catch (err) {
    console.error('GET /matches error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
