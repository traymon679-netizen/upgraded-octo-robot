import { useState, useEffect, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { api } from '../api';
import StreakCard from '../components/StreakCard';
import PremiumCard from '../components/PremiumCard';

type Mode = 'view' | 'edit';

function computeAge(birthDate: string): number {
  const today = new Date();
  const birth = new Date(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

export default function ProfileScreen() {
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('view');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [streakStatus, setStreakStatus] = useState<{
    streak_count: number;
    streak_start_date: string | null;
    checked_in_this_week: boolean;
    streak_freezes_remaining: number;
  } | null>(null);

  const [premiumStatus, setPremiumStatus] = useState<{
    is_premium: boolean;
    streak_freezes_remaining: number;
  }>({
    is_premium: false,
    streak_freezes_remaining: 0,
  });

  // Edit form state
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [gender, setGender] = useState('');
  const [preferGender, setPreferGender] = useState('');
  const [preferAgeMin, setPreferAgeMin] = useState(18);
  const [preferAgeMax, setPreferAgeMax] = useState(99);
  const [location, setLocation] = useState('');
  const [photos, setPhotos] = useState('');

  useEffect(() => {
    if (user) {
      setName(user.name);
      setBio(user.bio);
      setGender(user.gender);
      setPreferGender(user.prefer_gender);
      setPreferAgeMin(user.prefer_age_min);
      setPreferAgeMax(user.prefer_age_max);
      setLocation(user.location);
      setPhotos(
        typeof user.photos === 'string'
          ? user.photos
          : Array.isArray(user.photos)
            ? (user.photos as string[]).join(', ')
            : '[]'
      );
    }
  }, [user, mode]);

  useEffect(() => {
    loadStreakStatus();
    loadPremiumStatus();
  }, []);

  async function loadStreakStatus() {
    try {
      const data = await api.get<{
        streak_count: number;
        streak_start_date: string | null;
        last_weekly_checkin: string | null;
        checked_in_this_week: boolean;
        streak_freezes_remaining: number;
      }>('/api/streak/status');
      setStreakStatus(data);
    } catch {
      // streak status is non-critical
    }
  }

  async function loadPremiumStatus() {
    try {
      const data = await api.get<{
        is_premium: boolean;
        streak_freezes_remaining: number;
      }>('/api/premium/status');
      setPremiumStatus(data);
    } catch {
      // premium status is non-critical
    }
  }

  function getPhotoUrl(): string | null {
    if (!user) return null;
    try {
      const parsed = typeof user.photos === 'string' ? JSON.parse(user.photos) : user.photos;
      if (Array.isArray(parsed) && parsed.length > 0) return parsed[0];
    } catch {
      if (typeof user.photos === 'string' && user.photos.trim()) {
        return user.photos.split(',')[0].trim();
      }
    }
    return null;
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);

    try {
      const photoArray = photos
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await api.put('/api/profile', {
        name: name.trim(),
        bio: bio.trim(),
        gender,
        prefer_gender: preferGender,
        prefer_age_min: preferAgeMin,
        prefer_age_max: preferAgeMax,
        location: location.trim(),
        photos: JSON.stringify(photoArray),
      });

      await refreshUser();
      setSuccess('Profile updated!');
      setMode('view');
    } catch (err: any) {
      setError(err.message || 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  }

  async function handleCheckin() {
    await loadStreakStatus();
    await refreshUser();
  }

  if (!user) return null;

  const photoUrl = getPhotoUrl();
  const age = computeAge(user.birth_date);
  const displayStreak = streakStatus?.streak_count ?? user.streak_count;
  const displayCheckedIn = streakStatus?.checked_in_this_week ?? false;

  return (
    <div className="min-h-screen bg-bg-light pb-4">
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-center justify-between bg-white px-4 py-3 shadow-sm">
        <h1 className="text-xl font-bold text-text-dark">Profile</h1>
        <button
          onClick={() => {
            setMode(mode === 'view' ? 'edit' : 'view');
            setError('');
            setSuccess('');
          }}
          className="rounded-lg bg-fb-blue px-4 py-2 text-sm font-semibold text-white shadow-md transition-opacity hover:opacity-90"
        >
          {mode === 'view' ? 'Edit' : 'Cancel'}
        </button>
      </div>

      <div className="mx-auto max-w-lg px-4 pt-4 space-y-4">
        {error && (
          <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>
        )}
        {success && (
          <div className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-600">{success}</div>
        )}

        {mode === 'view' ? (
          <>
            {/* Profile card */}
            <div className="rounded-2xl bg-white p-6 shadow-md">
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#833AB4] via-[#FD1D1D] to-[#F77737]">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={user.name}
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <span className="text-3xl text-white">{user.name.charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <div>
                  <h2 className="text-2xl font-script font-bold text-text-dark">
                    {user.name}, {age}
                  </h2>
                  <p className="text-sm text-text-medium">
                    {user.gender} {user.location ? `· ${user.location}` : ''}
                  </p>
                </div>
              </div>

              {user.bio && (
                <p className="mt-4 text-sm text-text-dark leading-relaxed">{user.bio}</p>
              )}

              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-blue-100 px-3 py-1 text-blue-700">
                  👤 {user.gender}
                </span>
                <span className="rounded-full bg-purple-100 px-3 py-1 text-purple-700">
                  ❤️ Looking for: {user.prefer_gender}
                </span>
                <span className="rounded-full bg-blue-100 px-3 py-1 text-blue-700">
                  🎂 {user.prefer_age_min}–{user.prefer_age_max}
                </span>
              </div>
            </div>

            {/* Streak card */}
            <StreakCard
              streakCount={displayStreak}
              streakStartDate={streakStatus?.streak_start_date ?? user.streak_start_date}
              checkedInThisWeek={displayCheckedIn}
              streakFreezesRemaining={streakStatus?.streak_freezes_remaining ?? user.streak_freezes_remaining}
              onCheckin={handleCheckin}
            />

            {/* Premium card */}
            <PremiumCard
              isPremium={premiumStatus.is_premium || user.is_premium === 1}
              streakFreezesRemaining={premiumStatus.streak_freezes_remaining}
              onUpgrade={async () => {
                await loadPremiumStatus();
                await refreshUser();
              }}
              onFreezeUsed={async () => {
                await loadPremiumStatus();
                await loadStreakStatus();
              }}
            />

            {/* Refresh button */}
            <button
              onClick={async () => {
                await refreshUser();
                await loadStreakStatus();
              }}
              className="w-full rounded-lg border border-gray-300 bg-white py-3 text-sm font-medium text-text-medium transition-colors hover:bg-gray-50"
            >
              🔄 Refresh Profile
            </button>

            {/* Logout button */}
            <button
              onClick={() => {
                logout();
                navigate('/login', { replace: true });
              }}
              className="w-full rounded-lg border border-red-200 bg-white py-3 text-sm font-medium text-danger transition-colors hover:bg-red-50"
            >
              🚪 Log Out
            </button>
          </>
        ) : (
          /* Edit form */
          <form onSubmit={handleSave} className="rounded-2xl bg-white p-6 shadow-md space-y-4">
            <div>
              <label className="block text-sm font-medium text-text-dark">Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-text-dark focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-text-dark">Bio</label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-text-dark focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
                placeholder="Tell people about yourself..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-text-dark">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-text-dark focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="non-binary">Non-binary</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-text-dark">Preference: Gender</label>
              <select
                value={preferGender}
                onChange={(e) => setPreferGender(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-text-dark focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
              >
                <option value="all">All</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="non-binary">Non-binary</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-text-dark">Age Min</label>
                <input
                  type="number"
                  value={preferAgeMin}
                  onChange={(e) => setPreferAgeMin(Number(e.target.value))}
                  min={18}
                  max={99}
                  className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-text-dark focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-text-dark">Age Max</label>
                <input
                  type="number"
                  value={preferAgeMax}
                  onChange={(e) => setPreferAgeMax(Number(e.target.value))}
                  min={18}
                  max={99}
                  className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-text-dark focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-text-dark">Location</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-text-dark focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
                placeholder="City, State"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-text-dark">
                Photos (comma-separated URLs)
              </label>
              <input
                type="text"
                value={photos}
                onChange={(e) => setPhotos(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-text-dark focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
                placeholder="https://example.com/photo1.jpg, https://example.com/photo2.jpg"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-full bg-fb-blue py-3 font-semibold text-white shadow-md transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
