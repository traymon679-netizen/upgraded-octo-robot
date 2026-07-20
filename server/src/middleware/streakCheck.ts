import { Request, Response, NextFunction } from 'express';
import { performCheckin } from '../streak';

/**
 * Middleware that automatically records engagement on every authenticated
 * API request. Since better-sqlite3 is synchronous, this runs inline but
 * performs no DB write if the user already checked in this week (idempotent).
 *
 * Must be applied AFTER authMiddleware so that req.userId is set.
 */
export default function streakCheckMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (req.userId) {
    try {
      performCheckin(req.userId);
    } catch (err) {
      // Silently ignore — don't block the request on check-in errors
      console.error('streakCheckMiddleware error:', err);
    }
  }
  next();
}
