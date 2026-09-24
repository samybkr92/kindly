'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { MediaItem } from '@/lib/db/types';
import { sized } from '@/lib/media/src';

/**
 * A post's photos and videos. One item renders at its natural shape; several
 * become a swipeable carousel — native scroll-snap, so touch, trackpad and
 * keyboard all work without a gesture library.
 *
 * Carousel slides share a 4:5 frame (Instagram's portrait maximum) so the card
 * does not jump in height between slides.
 */
export function MediaCarousel({
  media,
  alt,
  href,
}: {
  media: MediaItem[];
  alt: string;
  /** Where tapping a slide goes (the post page); omitted on the post page. */
  href?: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  if (media.length === 1) {
    const body = <Slide item={media[0]} alt={alt} fit="natural" />;
    return href ? (
      <Link href={href} className="k-media block overflow-hidden">{body}</Link>
    ) : (
      <div className="k-media overflow-hidden">{body}</div>
    );
  }

  function go(to: number) {
    const el = track.current;
    if (!el) return;
    const next = Math.max(0, Math.min(media.length - 1, to));
    el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' });
  }

  return (
    <div
      className="group relative"
      role="region"
      aria-roledescription="carousel"
      aria-label={`${media.length} photos and videos`}
    >
      <div
        ref={track}
        tabIndex={0}
        className="k-media k-no-scrollbar flex aspect-[4/5] snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
          if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
        }}
      >
        {media.map((item, i) => (
          <div
            key={item.url}
            className="h-full w-full shrink-0 snap-center snap-always"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${media.length}`}
          >
            {href ? (
              <Link href={href} className="block h-full w-full" tabIndex={-1}>
                <Slide item={item} alt={alt} fit="cover" />
              </Link>
            ) : (
              <Slide item={item} alt={alt} fit="cover" />
            )}
          </div>
        ))}
      </div>

      <span className="k-chip-photo pointer-events-none absolute bottom-3 right-3 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums">
        {index + 1}/{media.length}
      </span>

      {/* Arrows for mouse users; touch users swipe. */}
      {index > 0 && <Arrow side="left" onClick={() => go(index - 1)} />}
      {index < media.length - 1 && <Arrow side="right" onClick={() => go(index + 1)} />}

      <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
        {media.map((item, i) => (
          <span
            key={item.url}
            className={`h-1.5 rounded-full bg-white shadow transition-all duration-300 ${
              i === index ? 'w-4 opacity-100' : 'w-1.5 opacity-55'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

function Slide({ item, alt, fit }: { item: MediaItem; alt: string; fit: 'natural' | 'cover' }) {
  // A single photo has no known shape until it loads. Hold a square's worth
  // of space meanwhile so the card does not jump from nothing to full height
  // — and check `complete` after hydration, for images that beat React to it.
  const img = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (img.current?.complete) setLoaded(true);
  }, []);

  const cls =
    fit === 'natural'
      ? `max-h-[75vh] w-full object-cover ${loaded ? '' : 'aspect-square'}`
      : 'h-full w-full object-cover';
  return item.type === 'video' ? (
    <video src={item.url} className={cls} controls playsInline preload="metadata" />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={img}
      src={sized(item.url, 576)}
      alt={alt}
      className={cls}
      loading="lazy"
      draggable={false}
      onLoad={() => setLoaded(true)}
    />
  );
}

function Arrow({ side, onClick }: { side: 'left' | 'right'; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={side === 'left' ? 'Previous' : 'Next'}
      onClick={onClick}
      className={`absolute top-1/2 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full
                  bg-white/90 text-black shadow-md transition-opacity hover:bg-white
                  sm:flex sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100
                  ${side === 'left' ? 'left-3' : 'right-3'}`}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={side === 'left' ? 'm14.5 6-6 6 6 6' : 'm9.5 6 6 6-6 6'} />
      </svg>
    </button>
  );
}
