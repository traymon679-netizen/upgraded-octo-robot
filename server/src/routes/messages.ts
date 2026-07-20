import { Router, Request, Response } from 'express';
import db from '../db';
import authMiddleware from '../middleware/auth';
import streakCheckMiddleware from '../middleware/streakCheck';
import { isMatchParticipant } from './matches';

const router = Router();

// All routes require auth + streak check
router.use(authMiddleware);
router.use(streakCheckMiddleware);

// GET /api/messages/:matchId — get messages for a match (with cursor pagination)
router.get('/:matchId', (req: Request, res: Response) => {
  try {
    const currentUserId = req.userId!;
    const matchId = parseInt(req.params.matchId, 10);

    if (isNaN(matchId)) {
      res.status(400).json({ error: 'Invalid match ID' });
      return;
    }

    // Check match exists
    const match = db
      .prepare('SELECT id, user1_id, user2_id FROM matches WHERE id = ?')
      .get(matchId) as { id: number; user1_id: number; user2_id: number } | undefined;

    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }

    // Verify current user is a participant
    if (!isMatchParticipant(matchId, currentUserId)) {
      res.status(403).json({ error: 'Not authorized to view these messages' });
      return;
    }

    const before = req.query.before as string | undefined;
    let messages: unknown[];

    if (before) {
      const beforeId = parseInt(before, 10);
      if (isNaN(beforeId)) {
        res.status(400).json({ error: 'Invalid before parameter' });
        return;
      }
      // Fetch up to 50 messages older than beforeId, newest-first
      messages = db
        .prepare(
          `SELECT id, sender_id, text, created_at
           FROM messages
           WHERE match_id = ? AND id < ?
           ORDER BY id DESC
           LIMIT 50`
        )
        .all(matchId, beforeId);
    } else {
      // Fetch last 50 messages, newest-first
      messages = db
        .prepare(
          `SELECT id, sender_id, text, created_at
           FROM messages
           WHERE match_id = ?
           ORDER BY id DESC
           LIMIT 50`
        )
        .all(matchId);
    }

    // Reverse to chronological (ASC) order for the client
    messages.reverse();

    res.json({ messages });
  } catch (err) {
    console.error('GET /messages/:matchId error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/messages/:matchId — send a message
router.post('/:matchId', (req: Request, res: Response) => {
  try {
    const currentUserId = req.userId!;
    const matchId = parseInt(req.params.matchId, 10);

    if (isNaN(matchId)) {
      res.status(400).json({ error: 'Invalid match ID' });
      return;
    }

    // Check match exists
    const match = db
      .prepare('SELECT id, user1_id, user2_id FROM matches WHERE id = ?')
      .get(matchId) as { id: number; user1_id: number; user2_id: number } | undefined;

    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }

    // Verify current user is a participant
    if (!isMatchParticipant(matchId, currentUserId)) {
      res.status(403).json({ error: 'Not authorized to send messages in this match' });
      return;
    }

    // Validate text
    const { text } = req.body;
    if (typeof text !== 'string' || text.trim().length === 0) {
      res.status(400).json({ error: 'Message text is required' });
      return;
    }
    if (text.length > 1000) {
      res.status(400).json({ error: 'Message text must be 1000 characters or fewer' });
      return;
    }

    // Insert the message
    const result = db
      .prepare('INSERT INTO messages (match_id, sender_id, text) VALUES (?, ?, ?)')
      .run(matchId, currentUserId, text.trim());

    // Fetch the inserted message to return
    const message = db
      .prepare('SELECT id, sender_id, text, created_at FROM messages WHERE id = ?')
      .get(Number(result.lastInsertRowid)) as {
      id: number;
      sender_id: number;
      text: string;
      created_at: string;
    };

    res.status(201).json({ message });
  } catch (err) {
    console.error('POST /messages/:matchId error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
