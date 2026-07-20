import { useNavigate } from 'react-router-dom';

export interface MatchUser {
  id: number;
  name: string;
  photos: string[];
  streak_count: number;
}

export interface LastMessage {
  text: string;
  created_at: string;
}

interface MatchRowProps {
  matchId: number;
  user: MatchUser;
  lastMessage: LastMessage | null;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export default function MatchRow({ matchId, user, lastMessage }: MatchRowProps) {
  const navigate = useNavigate();
  const photoUrls = user.photos;
  const hasPhoto = photoUrls.length > 0;
  const initials = getInitials(user.name);

  function handleClick() {
    navigate(`/chat/${matchId}`, { state: { otherUser: user } });
  }

  return (
    <button
      onClick={handleClick}
      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-gray-100 active:bg-gray-200"
    >
      {/* Avatar */}
      {hasPhoto ? (
        <img
          src={photoUrls[0]}
          alt={user.name}
          className="h-12 w-12 flex-shrink-0 rounded-full object-cover"
        />
      ) : (
        <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#833AB4] via-[#FD1D1D] to-[#F77737]">
          <span className="text-sm font-bold text-white">{initials}</span>
        </div>
      )}

      {/* Info */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-semibold text-text-dark">
            {user.name}
          </span>
          <span className="inline-flex flex-shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#F77737] px-2 py-0.5 text-xs font-semibold text-white">
            🔥 {user.streak_count}
          </span>
        </div>
        <p className="truncate text-sm text-text-medium">
          {lastMessage ? lastMessage.text : 'Say hi! 👋'}
        </p>
      </div>
    </button>
  );
}
