'use client';

import { useState } from 'react';
import { HeartIcon } from './ui/icons';

const EMOJI_REACTIONS = [
  { id: 'like', emoji: '❤️', label: 'Love' },
  { id: 'fire', emoji: '🔥', label: 'Fire' },
  { id: 'bravo', emoji: '👏', label: 'Bravo' },
  { id: 'idea', emoji: '💡', label: 'Inspiring' },
  { id: 'funny', emoji: '😂', label: 'Funny' },
] as const;

export type ReactionId = typeof EMOJI_REACTIONS[number]['id'];

export function ReactionPicker({
  liked,
  likeCount,
  onToggleLike,
}: {
  liked: boolean;
  likeCount: number;
  onToggleLike: (reaction?: ReactionId) => void;
}) {
  const [activeReaction, setActiveReaction] = useState<ReactionId | null>(liked ? 'like' : null);
  const [showPicker, setShowPicker] = useState(false);

  function handleSelect(id: ReactionId) {
    if (activeReaction === id) {
      setActiveReaction(null);
      onToggleLike();
    } else {
      setActiveReaction(id);
      if (!liked) onToggleLike(id);
    }
    setShowPicker(false);
  }

  const currentObj = EMOJI_REACTIONS.find((r) => r.id === activeReaction);

  return (
    <div className="relative inline-flex items-center">
      {showPicker && (
        <div
          className="absolute bottom-full left-0 mb-2 z-30 flex items-center gap-1.5 rounded-full border border-line bg-surface/95 p-1.5 shadow-float backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 duration-150"
          onMouseLeave={() => setShowPicker(false)}
        >
          {EMOJI_REACTIONS.map((r) => (
            <button
              key={r.id}
              type="button"
              title={r.label}
              onClick={() => handleSelect(r.id)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-lg transition-transform hover:scale-125 active:scale-90"
            >
              {r.emoji}
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          if (activeReaction) {
            setActiveReaction(null);
            onToggleLike();
          } else {
            setActiveReaction('like');
            onToggleLike('like');
          }
        }}
        onMouseEnter={() => setShowPicker(true)}
        aria-pressed={Boolean(activeReaction)}
        aria-label={`Reaction, ${likeCount} likes`}
        className={`inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold tabular-nums transition-[background-color,color,transform] duration-150 active:scale-95 ${
          activeReaction
            ? 'bg-like/10 text-like'
            : 'bg-ink/[0.06] text-ink/80 hover:bg-ink/10'
        }`}
      >
        {currentObj && currentObj.id !== 'like' ? (
          <span className="text-base leading-none">{currentObj.emoji}</span>
        ) : (
          <HeartIcon size={18} filled={Boolean(activeReaction)} className={activeReaction ? 'k-pop' : undefined} />
        )}
        <span>{likeCount}</span>
      </button>
    </div>
  );
}
