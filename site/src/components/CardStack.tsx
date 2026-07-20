import { useState, useCallback, useRef, useEffect } from 'react';
import ProfileCard from './ProfileCard';
import type { ProfileData } from './ProfileCard';

type SwipeDirection = 'like' | 'pass';

interface CardStackProps {
  profiles: ProfileData[];
  onSwipe: (direction: SwipeDirection, profileId: number) => void;
  onEmpty: () => void;
}

const SWIPE_THRESHOLD = 0.4; // 40% of card width
const MAX_ROTATION = 15; // degrees

export default function CardStack({
  profiles,
  onSwipe,
  onEmpty,
}: CardStackProps) {
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnimatingOut, setIsAnimatingOut] = useState(false);
  const [swipeDir, setSwipeDir] = useState<SwipeDirection | null>(null);
  const [removingProfileId, setRemovingProfileId] = useState<number | null>(
    null
  );

  const cardRef = useRef<HTMLDivElement>(null);
  const startX = useRef(0);
  const cardWidth = useRef(0);

  // Reset state when profiles change (card was removed by parent)
  useEffect(() => {
    setDragX(0);
    setIsDragging(false);
    setIsAnimatingOut(false);
    setSwipeDir(null);
    setRemovingProfileId(null);
  }, [profiles.length]);

  // Check for empty stack
  useEffect(() => {
    if (profiles.length === 0 && !isAnimatingOut) {
      onEmpty();
    }
  }, [profiles.length, isAnimatingOut, onEmpty]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (isAnimatingOut || profiles.length === 0) return;
      // Capture pointer for tracking outside the element
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      startX.current = e.clientX;
      if (cardRef.current) {
        cardWidth.current = cardRef.current.getBoundingClientRect().width;
      }
      setIsDragging(true);
    },
    [isAnimatingOut, profiles.length]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isDragging || isAnimatingOut) return;
      const delta = e.clientX - startX.current;
      setDragX(delta);
    },
    [isDragging, isAnimatingOut]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (!isDragging || isAnimatingOut || profiles.length === 0) return;
      setIsDragging(false);

      const delta = e.clientX - startX.current;
      const threshold = cardWidth.current * SWIPE_THRESHOLD;

      if (delta > threshold) {
        // Swipe right = like
        triggerSwipe('like', delta);
      } else if (delta < -threshold) {
        // Swipe left = pass
        triggerSwipe('pass', delta);
      } else {
        // Spring back
        setDragX(0);
      }
    },
    [isDragging, isAnimatingOut, profiles.length]
  );

  const triggerSwipe = useCallback(
    (direction: SwipeDirection, currentDelta: number) => {
      if (profiles.length === 0) return;
      const profileId = profiles[0].id;
      setIsAnimatingOut(true);
      setSwipeDir(direction);
      setRemovingProfileId(profileId);

      // Fly off screen in the direction
      const flyDistance =
        (direction === 'like' ? 1 : -1) *
        (cardWidth.current * 1.5 + Math.abs(currentDelta));
      setDragX(flyDistance);
    },
    [profiles]
  );

  const handleTransitionEnd = useCallback(() => {
    if (isAnimatingOut && removingProfileId !== null && swipeDir) {
      onSwipe(swipeDir, removingProfileId);
    }
  }, [isAnimatingOut, removingProfileId, swipeDir, onSwipe]);

  const handleButtonSwipe = useCallback(
    (direction: SwipeDirection) => {
      if (isAnimatingOut || profiles.length === 0) return;
      if (cardRef.current) {
        cardWidth.current = cardRef.current.getBoundingClientRect().width;
      }
      triggerSwipe(direction, 0);
    },
    [isAnimatingOut, profiles.length, triggerSwipe]
  );

  // Compute visible cards (current + up to 2 behind)
  const visibleCount = isAnimatingOut ? 0 : Math.min(profiles.length, 3);
  const visibleCards = profiles.slice(0, visibleCount);

  // If animating out and no more cards, still show the animating card briefly
  const topProfile = profiles[0];

  // Rotation based on drag
  const rotation =
    cardWidth.current > 0
      ? (dragX / cardWidth.current) * MAX_ROTATION
      : 0;

  // Opacity of like/pass labels
  const likeOpacity = Math.min(Math.max(dragX / (cardWidth.current * SWIPE_THRESHOLD), 0), 1);
  const passOpacity = Math.min(Math.max(-dragX / (cardWidth.current * SWIPE_THRESHOLD), 0), 1);

  return (
    <div className="relative mx-auto flex w-full max-w-sm flex-col items-center">
      {/* Card area */}
      <div
        className="relative w-full"
        style={{
          // Approximate aspect for a dating card; ~70vh on mobile
          height: 'min(70vh, 560px)',
        }}
      >
        {/* Background cards */}
        {visibleCards.slice(1).map((profile, i) => {
          const scale = 1 - (i + 1) * 0.05;
          const opacityVal = 1 - (i + 1) * 0.2;
          const translateY = (i + 1) * 12;
          return (
            <div
              key={profile.id}
              className="pointer-events-none absolute inset-0"
              style={{
                transform: `scale(${scale}) translateY(${translateY}px)`,
                opacity: opacityVal,
                zIndex: 0,
              }}
            >
              <ProfileCard profile={profile} />
            </div>
          );
        })}

        {/* Top card */}
        {topProfile && (
          <div
            ref={cardRef}
            className="absolute inset-0 z-10"
            style={{
              transform: `translateX(${dragX}px) rotate(${rotation}deg)`,
              transition:
                !isDragging && !isAnimatingOut
                  ? 'transform 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)'
                  : isAnimatingOut
                    ? 'transform 0.4s ease-out'
                    : 'none',
              cursor: isDragging ? 'grabbing' : 'grab',
              touchAction: 'none',
            }}
            onTransitionEnd={handleTransitionEnd}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
          >
            {/* LIKE / PASS labels */}
            <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-2xl">
              {/* LIKE label — top-right, green */}
              <div
                className="absolute right-6 top-8 rounded-lg border-4 border-green-500 px-4 py-2 text-3xl font-extrabold text-green-500"
                style={{
                  opacity: likeOpacity,
                  transform: `rotate(15deg)`,
                }}
              >
                LIKE
              </div>
              {/* PASS label — top-left, red */}
              <div
                className="absolute left-6 top-8 rounded-lg border-4 border-red-500 px-4 py-2 text-3xl font-extrabold text-red-500"
                style={{
                  opacity: passOpacity,
                  transform: `rotate(-15deg)`,
                }}
              >
                PASS
              </div>
            </div>

            <ProfileCard profile={topProfile} />
          </div>
        )}
      </div>

      {/* Action buttons */}
      {profiles.length > 0 && !isAnimatingOut && (
        <div className="mt-5 flex items-center gap-8">
          {/* Pass button (red X) */}
          <button
            onClick={() => handleButtonSwipe('pass')}
            className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-red-400 bg-white text-red-500 shadow-lg transition-transform hover:scale-110 active:scale-95"
            aria-label="Pass"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-8 w-8"
            >
              <path
                fillRule="evenodd"
                d="M6.72 5.66l11.62 11.62A8.25 8.25 0 006.72 5.66zm10.56 12.68L5.66 6.72a8.25 8.25 0 0011.62 11.62z"
                clipRule="evenodd"
              />
            </svg>
          </button>

          {/* Like button (green heart) */}
          <button
            onClick={() => handleButtonSwipe('like')}
            className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-green-400 bg-white text-green-500 shadow-lg transition-transform hover:scale-110 active:scale-95"
            aria-label="Like"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-8 w-8"
            >
              <path d="M11.645 20.91l-.007-.003-.022-.012a15.247 15.247 0 01-.383-.218 25.18 25.18 0 01-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0112 5.052 5.5 5.5 0 0116.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 01-4.244 3.17 15.247 15.247 0 01-.383.219l-.022.012-.007.004-.003.001a.752.752 0 01-.704 0l-.003-.001z" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
