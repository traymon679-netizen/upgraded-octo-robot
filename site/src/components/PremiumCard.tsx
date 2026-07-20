import { useState } from 'react';
import { api } from '../api';

interface PremiumCardProps {
  isPremium: boolean;
  streakFreezesRemaining: number;
  onUpgrade: () => void;
  onFreezeUsed: () => void;
}

export default function PremiumCard({
  isPremium,
  streakFreezesRemaining,
  onUpgrade,
  onFreezeUsed,
}: PremiumCardProps) {
  const [using, setUsing] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  async function handleUseFreeze() {
    setError('');
    setSuccessMsg('');
    setUsing(true);
    try {
      await api.post<{
        success: boolean;
        streak_freezes_remaining: number;
        last_weekly_checkin: string;
      }>('/api/premium/use-freeze');
      setSuccessMsg('Streak freeze used! Your streak is safe for this week. ❄️');
      onFreezeUsed();
    } catch (err: any) {
      setError(err.message || 'Failed to use freeze');
    } finally {
      setUsing(false);
    }
  }

  const [showPaidButton, setShowPaidButton] = useState(false);

  async function handleUpgrade() {
    window.open('https://buy.stripe.com/4gMdR93ig4Ve12K5Mr43S00', '_blank');
    setShowPaidButton(true);
  }

  async function handleVerifyPayment() {
    setError('');
    try {
      await api.post('/api/premium/upgrade');
      onUpgrade();
    } catch (err: any) {
      setError(err.message || 'Failed to upgrade');
    }
  }

  // --- Non-premium view ---
  if (!isPremium) {
    return (
      <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-md">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-2xl">⭐</span>
          <h2 className="text-lg font-bold text-fb-blue">Go Premium — $12/month</h2>
        </div>

        <ul className="space-y-2 mb-4 text-sm text-text-dark">
          <li className="flex items-start gap-2">
            <span className="text-fb-blue mt-0.5">🔍</span>
            <span>See exact streak lengths — know who's truly committed</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-fb-blue mt-0.5">🎯</span>
            <span>Filter discovery by minimum streak — find serious daters</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-fb-blue mt-0.5">❄️</span>
            <span>1 streak freeze per quarter — protect your streak</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-fb-blue mt-0.5">🚀</span>
            <span>Profile boost — get seen by more people</span>
          </li>
        </ul>

        {error && (
          <p className="mb-3 text-sm text-danger">{error}</p>
        )}

        {!showPaidButton ? (
          <button
            onClick={handleUpgrade}
            className="w-full rounded-full bg-fb-blue py-3 font-semibold text-white shadow-md transition-opacity hover:opacity-90 active:scale-[0.98]"
          >
            Upgrade Now ⭐
          </button>
        ) : (
          <div className="space-y-2">
            <p className="text-sm text-text-medium text-center">
              Complete your payment in the new tab, then click below:
            </p>
            <button
              onClick={handleVerifyPayment}
              className="w-full rounded-full bg-success py-3 font-semibold text-white shadow-md transition-opacity hover:opacity-90 active:scale-[0.98]"
            >
              I've Paid — Activate Premium ✅
            </button>
          </div>
        )}
      </div>
    );
  }

  // --- Premium view ---
  return (
    <div className="rounded-2xl border border-blue-200 bg-white p-5 shadow-md">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-2xl">⭐</span>
          <h2 className="text-lg font-bold text-fb-blue">You're Premium!</h2>
        </div>
        <div className="flex gap-1">
          {Array.from({ length: 3 }, (_, i) => (
            <span
              key={i}
              className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                i < streakFreezesRemaining
                  ? 'bg-fb-blue text-white'
                  : 'bg-blue-100 text-blue-300'
              }`}
              title={i < streakFreezesRemaining ? 'Freeze available' : 'Freeze used'}
            >
              ❄️
            </span>
          ))}
        </div>
      </div>

      <p className="text-sm text-text-medium mb-4">
        {streakFreezesRemaining > 0
          ? `${streakFreezesRemaining} streak freeze${streakFreezesRemaining !== 1 ? 's' : ''} remaining this quarter`
          : 'No freezes remaining this quarter'}
      </p>

      {error && (
        <p className="mb-3 text-sm text-danger">{error}</p>
      )}
      {successMsg && (
        <p className="mb-3 text-sm text-success font-medium">{successMsg}</p>
      )}

      <button
        onClick={handleUseFreeze}
        disabled={using || streakFreezesRemaining === 0}
        className="w-full rounded-full bg-fb-blue py-3 font-semibold text-white shadow-md transition-opacity hover:opacity-90 disabled:opacity-50 active:scale-[0.98]"
      >
        {using ? 'Using freeze...' : 'Use Streak Freeze ❄️'}
      </button>
    </div>
  );
}
