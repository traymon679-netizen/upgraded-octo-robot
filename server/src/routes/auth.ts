import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import db from '../db';
import { generateToken } from '../middleware/auth';
import { validateEmail, validatePassword, validateRequired } from '../validate';

const router = Router();

/**
 * Return a user object with password_hash stripped out.
 */
function stripPassword(user: Record<string, unknown>) {
  const { password_hash, ...safe } = user;
  return safe;
}

// POST /api/auth/register
router.post('/register', (req: Request, res: Response) => {
  try {
    const { email, password, name, gender, birth_date } = req.body;

    // Validate required fields
    const missingErr = validateRequired(
      ['email', 'password', 'name', 'gender', 'birth_date'],
      req.body
    );
    if (missingErr) {
      res.status(400).json({ error: missingErr });
      return;
    }

    // Validate email format
    const emailErr = validateEmail(email);
    if (emailErr) {
      res.status(400).json({ error: emailErr });
      return;
    }

    // Validate password length
    const passwordErr = validatePassword(password);
    if (passwordErr) {
      res.status(400).json({ error: passwordErr });
      return;
    }

    // Validate gender
    const validGenders = ['male', 'female', 'non-binary', 'other'];
    if (!validGenders.includes(gender)) {
      res.status(400).json({ error: 'Invalid gender' });
      return;
    }

    // Validate birth_date format (simple ISO check)
    const dateRe = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRe.test(birth_date)) {
      res.status(400).json({ error: 'birth_date must be in YYYY-MM-DD format' });
      return;
    }

    // Hash password
    const password_hash = bcrypt.hashSync(password, 10);

    // Insert user
    let userId: number;
    try {
      const stmt = db.prepare(`
        INSERT INTO users (email, password_hash, name, gender, birth_date)
        VALUES (?, ?, ?, ?, ?)
      `);
      const result = stmt.run(email, password_hash, name, gender, birth_date);
      userId = Number(result.lastInsertRowid);
    } catch (err: unknown) {
      // SQLite UNIQUE constraint violation → duplicate email
      if (err instanceof Error && err.message.includes('UNIQUE')) {
        res.status(409).json({ error: 'Email already registered' });
        return;
      }
      throw err;
    }

    // Fetch the newly created user
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
    const token = generateToken({ userId, email });

    res.status(201).json({ token, user: stripPassword(user) });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/login
router.post('/login', (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    // Validate required fields
    const missingErr = validateRequired(['email', 'password'], req.body);
    if (missingErr) {
      res.status(400).json({ error: missingErr });
      return;
    }

    // Look up by email
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as Record<string, unknown> | undefined;
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    // Compare password
    const match = bcrypt.compareSync(password, user.password_hash as string);
    if (!match) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const token = generateToken({ userId: user.id as number, email: user.email as string });

    res.json({ token, user: stripPassword(user) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', (req: Request, res: Response) => {
  try {
    const { email } = req.body;

    const emailErr = validateEmail(email);
    if (emailErr) {
      res.status(400).json({ error: emailErr });
      return;
    }

    // Look up user by email
    const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: number } | undefined;
    if (!user) {
      // Don't reveal whether email exists, but we need the token
      // Return a generic message
      res.json({ message: 'If that email is registered, a reset token has been generated.' });
      return;
    }

    // Generate a random 32-char hex token
    const token = crypto.randomBytes(16).toString('hex');

    // Expires in 1 hour
    const expires_at = new Date(Date.now() + 3600 * 1000).toISOString();

    db.prepare(
      'INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES (?, ?, ?)'
    ).run(user.id, token, expires_at);

    res.json({
      message: 'Reset token generated',
      token, // In production, token would be emailed instead of returned
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', (req: Request, res: Response) => {
  try {
    const { token, new_password } = req.body;

    const missingErr = validateRequired(['token', 'new_password'], req.body);
    if (missingErr) {
      res.status(400).json({ error: missingErr });
      return;
    }

    const passwordErr = validatePassword(new_password);
    if (passwordErr) {
      res.status(400).json({ error: passwordErr });
      return;
    }

    // Find the token record
    const resetRecord = db.prepare(
      'SELECT * FROM password_reset_tokens WHERE token = ?'
    ).get(token) as { id: number; user_id: number; token: string; expires_at: string; used: number } | undefined;

    if (!resetRecord) {
      res.status(400).json({ error: 'Invalid or expired reset token' });
      return;
    }

    // Check if already used
    if (resetRecord.used) {
      res.status(400).json({ error: 'This reset token has already been used' });
      return;
    }

    // Check if expired
    if (new Date(resetRecord.expires_at) < new Date()) {
      res.status(400).json({ error: 'This reset token has expired' });
      return;
    }

    // Hash the new password
    const password_hash = bcrypt.hashSync(new_password, 10);

    // Update the user's password
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(password_hash, resetRecord.user_id);

    // Mark token as used
    db.prepare('UPDATE password_reset_tokens SET used = 1 WHERE id = ?').run(resetRecord.id);

    res.json({ message: 'Password reset successfully' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
