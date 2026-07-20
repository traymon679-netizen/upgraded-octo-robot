import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { api } from '../api';

type View = 'login' | 'forgot' | 'reset';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [view, setView] = useState<View>('login');

  // Login form
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Success message from query string (e.g. after password reset)
  const successMessage = searchParams.get('message');

  // Forgot password form
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotToken, setForgotToken] = useState<string | null>(null);
  const [forgotSubmitting, setForgotSubmitting] = useState(false);

  // Reset password form
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!email.trim()) {
      setError('Email is required');
      return;
    }
    if (!password) {
      setError('Password is required');
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate('/discover', { replace: true });
    } catch (err: any) {
      setError(err.message || 'Invalid email or password');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgotPassword(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!forgotEmail.trim()) {
      setError('Email is required');
      return;
    }

    setForgotSubmitting(true);
    try {
      const data = await api.post<{ message: string; token?: string }>(
        '/api/auth/forgot-password',
        { email: forgotEmail.trim() }
      );
      if (data.token) {
        setForgotToken(data.token);
        setResetToken(data.token);
        setView('reset');
      } else {
        // Email not found — still show success message but stay on forgot
        setError('');
        setForgotToken(null);
        // Show a friendly message
        alert(data.message);
      }
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
    } finally {
      setForgotSubmitting(false);
    }
  }

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!resetToken.trim()) {
      setError('Reset token is required');
      return;
    }
    if (!newPassword) {
      setError('New password is required');
      return;
    }
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setResetSubmitting(true);
    try {
      await api.post('/api/auth/reset-password', {
        token: resetToken.trim(),
        new_password: newPassword,
      });
      navigate('/login?message=' + encodeURIComponent('Password reset! Please log in.'), { replace: true });
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
    } finally {
      setResetSubmitting(false);
    }
  }

  function handleBackToLogin() {
    setView('login');
    setError('');
    setForgotToken(null);
    setResetToken('');
    setNewPassword('');
    setConfirmPassword('');
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg-light p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-lg">
        {/* Brand */}
        <div className="mb-6 text-center">
          <h1 className="text-5xl font-script font-bold text-fb-blue">Streak</h1>
          <p className="mt-1 text-sm text-text-medium">Consistency is the currency</p>
        </div>

        {/* Success message */}
        {successMessage && (
          <div className="mb-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">
            {successMessage}
          </div>
        )}

        {/* Error message */}
        {error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* Login Form */}
        {view === 'login' && (
          <>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-text-dark">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-text-dark placeholder-gray-400 focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
                  placeholder="you@example.com"
                  autoComplete="email"
                  inputMode="email"
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-text-dark">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-text-dark placeholder-gray-400 focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full bg-fb-blue py-3 font-semibold text-white shadow-md transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {submitting ? 'Logging in...' : 'Log In'}
              </button>
            </form>

            <p className="mt-4 text-center">
              <button
                type="button"
                onClick={() => { setView('forgot'); setError(''); }}
                className="text-sm text-fb-blue hover:underline"
              >
                Forgot password?
              </button>
            </p>

            <p className="mt-2 text-center text-sm text-text-medium">
              Don't have an account?{' '}
              <Link to="/register" className="font-medium text-fb-blue hover:underline">
                Sign up
              </Link>
            </p>
          </>
        )}

        {/* Forgot Password Form */}
        {view === 'forgot' && (
          <>
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div>
                <label htmlFor="forgotEmail" className="block text-sm font-medium text-text-dark">
                  Email
                </label>
                <input
                  id="forgotEmail"
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-text-dark placeholder-gray-400 focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
                  placeholder="you@example.com"
                  autoComplete="email"
                  inputMode="email"
                />
              </div>

              <button
                type="submit"
                disabled={forgotSubmitting}
                className="w-full rounded-full bg-fb-blue py-3 font-semibold text-white shadow-md transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {forgotSubmitting ? 'Sending...' : 'Send Reset Link'}
              </button>
            </form>

            <p className="mt-4 text-center">
              <button
                type="button"
                onClick={handleBackToLogin}
                className="text-sm text-fb-blue hover:underline"
              >
                ← Back to login
              </button>
            </p>
          </>
        )}

        {/* Reset Password Form */}
        {view === 'reset' && (
          <>
            {forgotToken && (
              <div className="mb-4 rounded-lg bg-blue-50 px-4 py-3 text-sm">
                <p className="font-medium text-blue-800">Reset token generated:</p>
                <p className="mt-1 break-all font-mono text-xs text-blue-700 select-all">
                  {forgotToken}
                </p>
                <p className="mt-1 text-xs text-blue-600">
                  In production, this would be emailed. Copy the token above to use below.
                </p>
              </div>
            )}

            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label htmlFor="resetToken" className="block text-sm font-medium text-text-dark">
                  Reset Token
                </label>
                <input
                  id="resetToken"
                  type="text"
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 font-mono text-sm text-text-dark placeholder-gray-400 focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
                  placeholder="Paste reset token here"
                />
              </div>

              <div>
                <label htmlFor="newPassword" className="block text-sm font-medium text-text-dark">
                  New Password
                </label>
                <input
                  id="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-text-dark placeholder-gray-400 focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
                  placeholder="••••••••"
                  autoComplete="new-password"
                  minLength={8}
                />
              </div>

              <div>
                <label htmlFor="confirmPassword" className="block text-sm font-medium text-text-dark">
                  Confirm Password
                </label>
                <input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-text-dark placeholder-gray-400 focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
                  placeholder="••••••••"
                  autoComplete="new-password"
                />
              </div>

              <button
                type="submit"
                disabled={resetSubmitting}
                className="w-full rounded-full bg-fb-blue py-3 font-semibold text-white shadow-md transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {resetSubmitting ? 'Resetting...' : 'Reset Password'}
              </button>
            </form>

            <p className="mt-4 text-center">
              <button
                type="button"
                onClick={handleBackToLogin}
                className="text-sm text-fb-blue hover:underline"
              >
                ← Back to login
              </button>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
