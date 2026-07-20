/**
 * Input validation helpers for the Streak dating app.
 * Lightweight — no library needed.
 */

/** Basic email format check. */
export function validateEmail(email: unknown): string | null {
  if (typeof email !== 'string' || email.trim().length === 0) {
    return 'Email is required';
  }
  // Simple regex: something@something.something
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!re.test(email)) {
    return 'Invalid email format';
  }
  return null;
}

/** Password must be at least 8 characters. */
export function validatePassword(password: unknown): string | null {
  if (typeof password !== 'string') {
    return 'Password is required';
  }
  if (password.length < 8) {
    return 'Password must be at least 8 characters';
  }
  return null;
}

/**
 * Check that all required fields exist in the body.
 * Returns the first missing field error, or null if all present.
 */
export function validateRequired(
  fields: string[],
  body: Record<string, unknown>
): string | null {
  for (const field of fields) {
    const value = body[field];
    if (value === undefined || value === null) {
      return `${field} is required`;
    }
    if (typeof value === 'string' && value.trim().length === 0) {
      return `${field} is required`;
    }
  }
  return null;
}
