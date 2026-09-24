import Link from 'next/link';
import { Fragment } from 'react';

/**
 * Plain text with #tags, @mentions and web links made clickable: tags open
 * Search, mentions open the profile, links open in a new tab with no referrer
 * and no search-rank borrowed (nofollow ugc). Everything else stays text —
 * nothing here ever renders user input as HTML.
 */
const TOKEN = /(https?:\/\/[^\s<]+[^\s<.,:;"')\]!?]|#[\p{L}\p{N}_-]{1,40}|@[A-Za-z0-9_]{3,24})/gu;

export function RichText({ text, tone = 'accent' }: { text: string; tone?: 'accent' | 'inherit' }) {
  const parts = text.split(TOKEN);
  // On a coloured chat bubble the accent may not read; links then keep the
  // bubble's own colour and are marked by weight and underline instead.
  const link = tone === 'accent' ? 'font-medium text-accent hover:underline' : 'font-semibold underline underline-offset-2';
  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
        if (part.startsWith('#')) {
          return (
            <Link key={i} href={`/explore?tag=${encodeURIComponent(part.slice(1).toLowerCase())}`} className={link}>
              {part}
            </Link>
          );
        }
        if (part.startsWith('@')) {
          return (
            <Link key={i} href={`/u/${part.slice(1)}`} className={link}>
              {part}
            </Link>
          );
        }
        return (
          <a key={i} href={part} target="_blank" rel="noopener noreferrer nofollow ugc" className={tone === 'accent' ? 'text-accent underline underline-offset-2' : link}>
            {part.replace(/^https?:\/\//, '')}
          </a>
        );
      })}
    </>
  );
}
