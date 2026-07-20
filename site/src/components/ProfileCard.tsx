import { useMemo } from 'react';

export interface ProfileData {
  id: number;
  name: string;
  bio: string;
  age: number;
  location: string;
  photos: string; // JSON string array
  streak_count: number;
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

interface ProfileCardProps {
  profile: ProfileData;
  style?: React.CSSProperties;
}

export default function ProfileCard({ profile, style }: ProfileCardProps) {
  const photoUrls = useMemo(() => parsePhotos(profile.photos), [profile.photos]);
  const hasPhoto = photoUrls.length > 0;
  const initials = useMemo(() => getInitials(profile.name), [profile.name]);

  return (
    <div
      className="absolute inset-0 select-none overflow-hidden rounded-2xl bg-white shadow-xl"
      style={style}
    >
      {/* Photo area — top 65% */}
      <div className="relative h-[65%] w-full">
        {hasPhoto ? (
          <img
            src={photoUrls[0]}
            alt={profile.name}
            className="h-full w-full object-cover"
            draggable={false}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#833AB4] via-[#FD1D1D] to-[#F77737]">
            <span className="text-6xl font-bold text-white/80">{initials}</span>
          </div>
        )}

        {/* Gradient overlay at bottom of photo for text readability */}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 via-black/40 to-transparent px-4 pb-4 pt-12">
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-white">
              {profile.name}, {profile.age}
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#F77737] px-2.5 py-0.5 text-sm font-semibold text-white">
              🔥 {profile.streak_count}
            </span>
          </div>
          {profile.location && (
            <p className="mt-1 text-sm text-white/80">📍 {profile.location}</p>
          )}
        </div>
      </div>

      {/* Bio section — bottom 35% */}
      <div className="h-[35%] px-4 py-3">
        {profile.bio ? (
          <p className="line-clamp-2 text-sm leading-relaxed text-text-dark">
            {profile.bio}
          </p>
        ) : (
          <p className="text-sm italic text-text-medium">No bio yet</p>
        )}
      </div>
    </div>
  );
}
