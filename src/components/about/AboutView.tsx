import Link from 'next/link';
import type { ProfileAbout } from '@/lib/db/types';
import { HOBBY_LEVELS, LANGUAGE_LEVELS } from '@/lib/validation/schemas';
import { Card, Empty } from '@/components/ui/primitives';
import { label } from './labels';

/**
 * The About tab on a profile — LinkedIn's structure, pointed at the person
 * rather than the job. Sections with nothing in them are not rendered at all;
 * a wall of empty headings says "unfinished" louder than no section does.
 */
export function AboutView({ about, isSelf }: { about: ProfileAbout; isSelf: boolean }) {
  const hasAnything = Object.values(about).some((list) => list.length > 0);

  if (!hasAnything) {
    return (
      <div className="flex flex-col items-center">
        <Empty
          title="Nothing here yet"
          body={
            isSelf
              ? 'Hobbies, languages, favorites, the places that shaped you — add them so people know you by more than a photo.'
              : undefined
          }
        />
        {isSelf && (
          <Link
            href="/settings?tab=about"
            className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-bg hover:opacity-85"
          >
            Fill in your About
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {about.currently.length > 0 && (
        <Block title="Currently">
          <dl className="flex flex-col gap-2">
            {about.currently.map((c, i) => (
              <div key={i} className="flex gap-3 text-sm">
                <dt className="w-24 shrink-0 text-muted">{label(c.kind)}</dt>
                <dd className="min-w-0 text-ink">{c.value}</dd>
              </div>
            ))}
          </dl>
        </Block>
      )}

      {about.hobbies.length > 0 && (
        <Block title="Hobbies">
          <ul className="flex flex-col gap-2.5">
            {about.hobbies.map((h) => (
              <li key={h.name} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate text-ink">{h.name}</span>
                <span className="flex shrink-0 items-center gap-2.5 text-muted">
                  {h.since && <span className="text-xs tabular-nums">since {h.since}</span>}
                  <Meter
                    value={HOBBY_LEVELS.indexOf(h.level) + 1}
                    of={HOBBY_LEVELS.length}
                    title={label(h.level)}
                  />
                </span>
              </li>
            ))}
          </ul>
        </Block>
      )}

      {about.skills.length > 0 && (
        <Block title="Skills">
          <ul className="flex flex-wrap gap-2">
            {about.skills.map((s) => (
              <li
                key={s}
                className="rounded-full border border-line bg-raised px-3 py-1 text-sm text-ink"
              >
                {s}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {about.languages.length > 0 && (
        <Block title="Languages">
          <ul className="flex flex-col gap-2.5">
            {about.languages.map((l) => (
              <li key={l.name} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-ink">{l.name}</span>
                <Meter
                  value={LANGUAGE_LEVELS.indexOf(l.level) + 1}
                  of={LANGUAGE_LEVELS.length}
                  title={label(l.level)}
                />
              </li>
            ))}
          </ul>
        </Block>
      )}

      {about.favorites.length > 0 && (
        <Block title="Favorites">
          <Grouped items={about.favorites} groupOf={(f) => f.kind} textOf={(f) => f.value} />
        </Block>
      )}

      {about.places.length > 0 && (
        <Block title="Places">
          <Grouped items={about.places} groupOf={(p) => p.kind} textOf={(p) => p.name} />
        </Block>
      )}

      {about.links.length > 0 && (
        <Block title="Links">
          <ul className="flex flex-col gap-1">
            {about.links.map((l) => (
              <li key={l.url}>
                {/* User-supplied links: noopener so the page can't reach back
                    into kindly, nofollow + ugc so they borrow no search rank. */}
                <a
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow ugc"
                  className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-2
                             text-sm hover:bg-ink/5"
                >
                  <span className="text-ink">{l.label}</span>
                  <span className="truncate text-xs text-muted">{hostOf(l.url)} ↗</span>
                </a>
              </li>
            ))}
          </ul>
        </Block>
      )}

      {isSelf && (
        <Link
          href="/settings?tab=about"
          className="self-start rounded-full border border-line px-4 py-2 text-sm text-ink hover:bg-ink/5"
        >
          Edit About
        </Link>
      )}
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="p-4 sm:p-5">
      <h3 className="mb-3 text-[13px] font-semibold text-muted">{title}</h3>
      {children}
    </Card>
  );
}

/** Dots filled to the level. The level name sits beside it as real text. */
function Meter({ value, of, title }: { value: number; of: number; title: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className="text-xs text-muted">{title}</span>
      <span className="flex gap-1" aria-hidden>
        {Array.from({ length: of }, (_, i) => (
          <span
            key={i}
            className={`h-1.5 w-1.5 rounded-full ${i < value ? 'bg-accent' : 'bg-line'}`}
          />
        ))}
      </span>
    </span>
  );
}

function Grouped<T>({
  items, groupOf, textOf,
}: {
  items: T[];
  groupOf: (item: T) => string;
  textOf: (item: T) => string;
}) {
  const groups = new Map<string, string[]>();
  for (const item of items) {
    const g = groupOf(item);
    groups.set(g, [...(groups.get(g) ?? []), textOf(item)]);
  }

  return (
    <dl className="flex flex-col gap-2.5">
      {[...groups.entries()].map(([group, values]) => (
        <div key={group} className="flex gap-3 text-sm">
          <dt className="w-24 shrink-0 text-muted">{label(group)}</dt>
          <dd className="min-w-0 text-ink">{values.join(' · ')}</dd>
        </div>
      ))}
    </dl>
  );
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
