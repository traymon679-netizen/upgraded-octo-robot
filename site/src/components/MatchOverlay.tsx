import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

export interface MatchData {
  id: number;
  user: {
    id: number;
    name: string;
    photos: string;
    age: number;
  };
}

interface MatchOverlayProps {
  match: MatchData;
  currentUser: {
    name: string;
    photos: string;
  };
  onClose: () => void;
}

function parsePhotos(photos: string): string[] {
  try {
    const parsed = JSON.parse(photos);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function PhotoCircle({
  photos,
  name,
}: {
  photos: string[];
  name: string;
}) {
  if (photos.length > 0) {
    return (
      <img
        src={photos[0]}
        alt={name}
        className="h-28 w-28 rounded-full border-4 border-white object-cover shadow-lg"
      />
    );
  }
  return (
    <div className="flex h-28 w-28 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-orange-400 to-red-500 shadow-lg">
      <span className="text-2xl font-bold text-white">
        {getInitials(name)}
      </span>
    </div>
  );
}

export default function MatchOverlay({
  match,
  currentUser,
  onClose,
}: MatchOverlayProps) {
  const navigate = useNavigate();
  const matchedPhotos = useMemo(
    () => parsePhotos(match.user.photos),
    [match.user.photos]
  );
  const myPhotos = useMemo(
    () => parsePhotos(currentUser.photos),
    [currentUser.photos]
  );

  const handleSendMessage = () => {
    navigate(`/chat/${match.id}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div className="w-full max-w-sm rounded-3xl bg-white px-6 py-10 text-center shadow-2xl">
        <h1 className="text-4xl font-extrabold text-orange-600">
          It's a Match! 🔥
        </h1>
        <p className="mt-2 text-gray-500">
          You and {match.user.name} liked each other
        </p>

        {/* Photos side by side */}
        <div className="mt-8 flex items-center justify-center gap-6">
          <div className="flex flex-col items-center gap-2">
            <PhotoCircle photos={myPhotos} name={currentUser.name} />
            <span className="text-sm font-medium text-gray-700">
              {currentUser.name}
            </span>
          </div>
          <span className="text-3xl">💕</span>
          <div className="flex flex-col items-center gap-2">
            <PhotoCircle
              photos={matchedPhotos}
              name={match.user.name}
            />
            <span className="text-sm font-medium text-gray-700">
              {match.user.name}
            </span>
          </div>
        </div>

        {/* Action buttons */}
        <div className="mt-8 flex flex-col gap-3">
          <button
            onClick={handleSendMessage}
            className="w-full rounded-full bg-gradient-to-r from-orange-500 to-red-500 py-3 font-semibold text-white shadow-lg transition-transform hover:scale-105 active:scale-95"
          >
            Send a Message
          </button>
          <button
            onClick={onClose}
            className="w-full rounded-full border-2 border-gray-200 py-3 font-semibold text-gray-600 transition-colors hover:bg-gray-50 active:bg-gray-100"
          >
            Keep Swiping
          </button>
        </div>
      </div>
    </div>
  );
}
