import { Router, Request, Response } from 'express';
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

export default router;
