import { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import MatchRow from '../components/MatchRow';
import type { MatchUser, LastMessage } from '../components/MatchRow';

interface Match {
  id: number;
  user: MatchUser;
  last_message: LastMessage | null;
  created_at: string;
}

interface MatchesResponse {
  matches: Match[];
}

function SkeletonRow() {
  return (
    <div className="flex animate-pulse items-center gap-3 px-4 py-3">
      <div className="h-12 w-12 flex-shrink-0 rounded-full bg-gray-200" />
      <div className="flex-1 space-y-2">
        <div className="h-4 w-24 rounded bg-gray-200" />
        <div className="h-3 w-48 rounded bg-gray-200" />
      </div>
    </div>
  );
}

export default function MatchesScreen() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMatches = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.get<MatchesResponse>('/api/matches');
      setMatches(data.matches);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load matches');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMatches();
  }, [fetchMatches]);

  // --- Loading state ---
  if (isLoading) {
    return (
      <div>
        <div className="border-b border-gray-200 px-4 py-3">
          <h1 className="text-xl font-bold text-text-dark">Matches</h1>
        </div>
        <SkeletonRow />
        <SkeletonRow />
        <SkeletonRow />
        <SkeletonRow />
        <SkeletonRow />
      </div>
    );
  }

  // --- Error state ---
  if (error) {
    return (
      <div className="flex min-h-[80vh] items-center justify-center px-4">
        <div className="text-center">
          <div className="text-5xl">😕</div>
          <p className="mt-3 text-sm text-text-medium">{error}</p>
          <button
            onClick={fetchMatches}
            className="mt-4 rounded-full bg-fb-blue px-6 py-2.5 text-sm font-semibold text-white shadow transition-colors hover:bg-fb-blue-dark"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  // --- Empty state ---
  if (matches.length === 0) {
    return (
      <div className="flex min-h-[80vh] items-center justify-center px-4">
        <div className="text-center">
          <div className="text-6xl">🔥</div>
          <h2 className="mt-4 text-xl font-bold text-text-dark">
            No matches yet — keep swiping!
          </h2>
          <p className="mt-2 text-sm text-text-medium">
            When someone you like also likes you, they'll appear here.
          </p>
          <a
            href="/discover"
            className="mt-4 inline-block rounded-full bg-fb-blue px-6 py-2.5 text-sm font-semibold text-white shadow transition-colors hover:bg-fb-blue-dark"
          >
            Discover People
          </a>
        </div>
      </div>
    );
  }

  // --- Matches list ---
  return (
    <div>
      <div className="sticky top-0 z-10 border-b border-gray-200 bg-white">
        <div className="flex items-center justify-between px-4 py-3">
          <h1 className="text-xl font-bold text-text-dark">Matches</h1>
          <button
            onClick={fetchMatches}
            className="text-sm font-medium text-fb-blue hover:underline"
          >
            Refresh
          </button>
        </div>
      </div>
      <div className="divide-y divide-gray-100">
        {matches.map((match) => (
          <MatchRow
            key={match.id}
            matchId={match.id}
            user={match.user}
            lastMessage={match.last_message}
          />
        ))}
      </div>
    </div>
  );
}
