import { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import { useAuth } from '../hooks/useAuth';
import CardStack from '../components/CardStack';
import MatchOverlay from '../components/MatchOverlay';
import type { ProfileData } from '../components/ProfileCard';
import type { MatchData } from '../components/MatchOverlay';

type SwipeDirection = 'like' | 'pass';

interface DiscoveryResponse {
  profiles: ProfileData[];
}

interface SwipeResponse {
  match: MatchData | null;
}

interface PremiumStatus {
  is_premium: boolean;
  streak_freezes_remaining: number;
}

const STREAK_FILTERS = [
  { label: 'Any streak', value: 0 },
  { label: '3+ weeks', value: 3 },
  { label: '5+ weeks', value: 5 },
  { label: '10+ weeks', value: 10 },
] as const;

export default function DiscoverScreen() {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState<ProfileData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [match, setMatch] = useState<MatchData | null>(null);
  const [isPremium, setIsPremium] = useState(false);
  const [minStreak, setMinStreak] = useState(0);

  const fetchProfiles = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      let url = '/api/discovery?limit=20';
      if (minStreak > 0) {
        url += `&min_streak=${minStreak}`;
      }
      const data = await api.get<DiscoveryResponse>(url);
      setProfiles(data.profiles);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load profiles'
      );
    } finally {
      setIsLoading(false);
    }
  }, [minStreak]);

  useEffect(() => {
    // Fetch premium status independently
    api.get<PremiumStatus>('/api/premium/status')
      .then((status) => setIsPremium(status.is_premium))
      .catch(() => {}); // Non-critical
  }, []);

  useEffect(() => {
    fetchProfiles();
  }, [fetchProfiles]);

  const handleSwipe = useCallback(
    async (direction: SwipeDirection, profileId: number) => {
      // Remove the swiped profile from the stack immediately
      setProfiles((prev) => prev.filter((p) => p.id !== profileId));

      try {
        const data = await api.post<SwipeResponse>('/api/swipe', {
          swiped_id: profileId,
          direction,
        });

        if (data.match) {
          setMatch(data.match);
        }
      } catch {
        // Swipe recorded optimistically; the profile was already removed.
        // If the API fails, the swipe won't be persisted, but the UI
        // won't show the profile again in this session.
      }
    },
    []
  );

  const handleEmpty = useCallback(() => {
    // No action needed — the empty state renders inline
  }, []);

  const handleMatchClose = useCallback(() => {
    setMatch(null);
  }, []);

  const handleFilterChange = useCallback((value: number) => {
    setMinStreak(value);
  }, []);

  // --- Render: Loading state ---
  if (isLoading) {
    return (
      <div className="flex min-h-[80vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-16 w-16 animate-spin rounded-full border-4 border-blue-200 border-t-fb-blue" />
          <p className="mt-4 text-sm text-text-medium">Finding people near you...</p>
        </div>
      </div>
    );
  }

  // --- Render: Error state ---
  if (error) {
    return (
      <div className="flex min-h-[80vh] items-center justify-center px-4">
        <div className="text-center">
          <div className="text-5xl">😕</div>
          <p className="mt-3 text-sm text-text-medium">{error}</p>
          <button
            onClick={fetchProfiles}
            className="mt-4 rounded-full bg-fb-blue px-6 py-2.5 text-sm font-semibold text-white shadow transition-colors hover:bg-fb-blue-dark"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  // --- Render: Empty state ---
  if (profiles.length === 0 && !isLoading) {
    return (
      <div className="flex min-h-[80vh] items-center justify-center px-4">
        <div className="text-center">
          <div className="text-6xl">🔥</div>
          <h2 className="mt-4 text-xl font-bold text-text-dark">
            No more profiles nearby
          </h2>
          <p className="mt-2 text-sm text-text-medium">
            Check back after you maintain your streak!
          </p>
        </div>
      </div>
    );
  }

  // --- Render: Profiles ---
  return (
    <div className="px-2 py-4">
      {/* Premium streak filter bar */}
      {isPremium && (
        <div className="mb-4 flex items-center justify-center gap-2">
          <span className="text-xs font-medium text-text-medium mr-1">🔥</span>
          {STREAK_FILTERS.map((filter) => (
            <button
              key={filter.value}
              onClick={() => handleFilterChange(filter.value)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                minStreak === filter.value
                  ? 'bg-fb-blue text-white shadow'
                  : 'bg-white text-text-medium hover:bg-blue-50 border border-gray-200'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      )}

      <CardStack
        profiles={profiles}
        onSwipe={handleSwipe}
        onEmpty={handleEmpty}
      />

      {/* Match overlay */}
      {match && user && (
        <MatchOverlay
          match={match}
          currentUser={{
            name: user.name,
            photos: user.photos,
          }}
          onClose={handleMatchClose}
        />
      )}
    </div>
  );
}
