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
    <div className="overflow-hidden rounded-2xl shadow-md">
      {/* Instagram gradient top bar */}
      <div className="bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#F77737] px-5 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-4xl">🔥</span>
            <div>
              <div className="text-4xl font-script font-bold text-white">{streakCount}</div>
              <div className="text-sm text-white/80">week streak</div>
            </div>
          </div>
          <div>
            {checkedInThisWeek ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 text-sm font-medium text-white">
                ✅ Checked in
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 text-sm font-medium text-white">
                ⚠️ Not checked in
              </span>
            )}
          </div>
        </div>
      </div>

      {/* White card body */}
      <div className="bg-white px-5 py-4">
        {streakStartDate && (
          <p className="text-xs text-text-medium">
            Streak started: {new Date(streakStartDate).toLocaleDateString()}
          </p>
        )}

        {streakFreezesRemaining > 0 && (
          <p className="mt-1 text-xs text-fb-blue">
            ❄️ {streakFreezesRemaining} freeze{streakFreezesRemaining !== 1 ? 's' : ''} remaining
          </p>
        )}

        {error && (
          <p className="mt-2 text-sm text-danger">{error}</p>
        )}

        {!checkedInThisWeek && (
          <button
            onClick={handleCheckin}
            disabled={checkingIn}
            className="mt-4 w-full rounded-full bg-fb-blue py-3 font-semibold text-white shadow-md transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {checkingIn ? 'Checking in...' : 'Check In 🔥'}
          </button>
        )}
      </div>
    </div>
  );
}
