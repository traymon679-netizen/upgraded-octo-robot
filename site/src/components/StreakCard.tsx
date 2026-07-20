import { useState } from 'react';
import { api } from '../api';

interface StreakCardProps {
  streakCount: number;
  streakStartDate: string | null;
  checkedInThisWeek: boolean;
  streakFreezesRemaining: number;
  onCheckin: () => void;
}

export default function StreakCard({
  streakCount,
  streakStartDate,
  checkedInThisWeek,
  streakFreezesRemaining,
  onCheckin,
}: StreakCardProps) {
  const [checkingIn, setCheckingIn] = useState(false);
  const [error, setError] = useState('');

  async function handleCheckin() {
    setError('');
    setCheckingIn(true);
    try {
      await api.post('/api/streak/checkin');
      onCheckin();
    } catch (err: any) {
      setError(err.message || 'Check-in failed');
    } finally {
      setCheckingIn(false);
    }
  }

  return (
    <div className="rounded-2xl bg-gradient-to-br from-orange-50 to-red-50 p-5 shadow-md">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-4xl">🔥</span>
          <div>
            <div className="text-3xl font-bold text-gray-800">{streakCount}</div>
            <div className="text-sm text-gray-500">week streak</div>
          </div>
        </div>
        <div>
          {checkedInThisWeek ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-sm font-medium text-green-700">
              ✅ Checked in
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-yellow-100 px-3 py-1 text-sm font-medium text-yellow-700">
              ⚠️ Not checked in
            </span>
          )}
        </div>
      </div>

      {streakStartDate && (
        <p className="mt-3 text-xs text-gray-500">
          Streak started: {new Date(streakStartDate).toLocaleDateString()}
        </p>
      )}

      {streakFreezesRemaining > 0 && (
        <p className="mt-1 text-xs text-blue-600">
          ❄️ {streakFreezesRemaining} freeze{streakFreezesRemaining !== 1 ? 's' : ''} remaining
        </p>
      )}

      {error && (
        <p className="mt-2 text-sm text-red-500">{error}</p>
      )}

      {!checkedInThisWeek && (
        <button
          onClick={handleCheckin}
          disabled={checkingIn}
          className="mt-4 w-full rounded-lg bg-gradient-to-r from-orange-500 to-red-500 py-3 font-semibold text-white shadow-md transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {checkingIn ? 'Checking in...' : 'Check In 🔥'}
        </button>
      )}
    </div>
  );
}
