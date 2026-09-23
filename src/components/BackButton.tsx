'use client';

import { useRouter } from 'next/navigation';
import { BackIcon } from './ui/icons';

/**
 * Round back button that returns to wherever you came from — a profile is
 * reached from the feed, a post, search or a chat — falling back to a fixed
 * page when there is no history (opened from a shared link).
 */
export function BackButton({ fallback, className = '' }: { fallback: string; className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label="Back"
      onClick={() => (window.history.length > 1 ? router.back() : router.push(fallback))}
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-transform active:scale-90 ${className}`}
    >
      <BackIcon size={20} />
    </button>
  );
}
