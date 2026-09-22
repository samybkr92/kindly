'use client';

import { useRef, useState, useTransition } from 'react';
import type { ProfileAbout } from '@/lib/db/types';
import { saveAboutSectionAction } from '@/app/actions/profile';
import {
  ABOUT_LIMITS, CURRENTLY_KINDS, FAVORITE_KINDS, HOBBY_LEVELS, LANGUAGE_LEVELS, PLACE_KINDS,
  type AboutSection,
} from '@/lib/validation/schemas';
import { Button, Card, Input, Select } from '@/components/ui/primitives';
import { CloseIcon } from '@/components/ui/icons';
import { label } from './labels';

type Row = Record<string, string>;

type Column =
  | { key: string; kind: 'text' | 'url'; label: string; max: number; placeholder: string }
  | { key: string; kind: 'select'; label: string; options: readonly string[] }
  | { key: string; kind: 'year'; label: string };

type Status = { kind: 'ok' | 'error'; message: string } | null;

/**
 * Editors for the LinkedIn-style About sections.
 *
 * Each section saves on its own. A single save button across eight sections
 * means one bad link blocks saving your hobbies, and the error has to explain
 * which of forty fields is wrong. Per-section saves keep a failure local to
 * the thing that failed.
 */
export function AboutEditor({ about }: { about: ProfileAbout }) {
  return (
    <div className="flex flex-col gap-4">
      <ListSection
        section="currently"
        title="Currently"
        hint="What has your attention right now."
        columns={[
          { key: 'kind', kind: 'select', label: 'What', options: CURRENTLY_KINDS },
          { key: 'value', kind: 'text', label: 'Title', max: 80, placeholder: 'Norwegian Wood' },
        ]}
        blank={{ kind: 'reading', value: '' }}
        initial={about.currently.map((c) => ({ kind: c.kind, value: c.value }))}
        addLabel="Add something"
      />

      <ListSection
        section="hobbies"
        title="Hobbies"
        hint="What you do for the love of it — and how deep you are."
        columns={[
          { key: 'name', kind: 'text', label: 'Hobby', max: 40, placeholder: 'Film photography' },
          { key: 'level', kind: 'select', label: 'Level', options: HOBBY_LEVELS },
          { key: 'since', kind: 'year', label: 'Since' },
        ]}
        blank={{ name: '', level: 'learning', since: '' }}
        initial={about.hobbies.map((h) => ({
          name: h.name,
          level: h.level,
          since: h.since ? String(h.since) : '',
        }))}
        addLabel="Add a hobby"
      />

      <SkillsSection initial={about.skills} />

      <ListSection
        section="languages"
        title="Languages"
        hint="What you can talk, joke or argue in."
        columns={[
          { key: 'name', kind: 'text', label: 'Language', max: 30, placeholder: 'French' },
          { key: 'level', kind: 'select', label: 'Level', options: LANGUAGE_LEVELS },
        ]}
        blank={{ name: '', level: 'conversational' }}
        initial={about.languages.map((l) => ({ name: l.name, level: l.level }))}
        addLabel="Add a language"
      />

      <ListSection
        section="favorites"
        title="Favorites"
        hint="The books, films, albums and food that say something about you."
        columns={[
          { key: 'kind', kind: 'select', label: 'Kind', options: FAVORITE_KINDS },
          { key: 'value', kind: 'text', label: 'Favorite', max: 80, placeholder: 'In the Mood for Love' },
        ]}
        blank={{ kind: 'film', value: '' }}
        initial={about.favorites.map((f) => ({ kind: f.kind, value: f.value }))}
        addLabel="Add a favorite"
      />

      <ListSection
        section="places"
        title="Places"
        hint="Where you're from, where you've lived, where you're going."
        columns={[
          { key: 'name', kind: 'text', label: 'Place', max: 60, placeholder: 'Algiers' },
          { key: 'kind', kind: 'select', label: 'Kind', options: PLACE_KINDS },
        ]}
        blank={{ name: '', kind: 'visited' }}
        initial={about.places.map((p) => ({ name: p.name, kind: p.kind }))}
        addLabel="Add a place"
      />

      <ListSection
        section="links"
        title="Links"
        hint="Your site, a playlist, a portfolio. https links only."
        columns={[
          { key: 'label', kind: 'text', label: 'Label', max: 30, placeholder: 'Portfolio' },
          { key: 'url', kind: 'url', label: 'Link', max: 200, placeholder: 'https://' },
        ]}
        blank={{ label: '', url: '' }}
        initial={about.links.map((l) => ({ label: l.label, url: l.url }))}
        addLabel="Add a link"
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared plumbing
// ---------------------------------------------------------------------------

function useSectionSave(section: AboutSection, initialSnapshot: string) {
  const [saved, setSaved] = useState(initialSnapshot);
  const [status, setStatus] = useState<Status>(null);
  const [pending, startTransition] = useTransition();

  function save(payload: unknown, snapshot: string) {
    setStatus(null);
    startTransition(async () => {
      const res = await saveAboutSectionAction(section, payload);
      if (res.ok) {
        setSaved(snapshot);
        setStatus({ kind: 'ok', message: 'Saved' });
      } else {
        setStatus({ kind: 'error', message: res.error });
      }
    });
  }

  return { saved, status, pending, save };
}

function SectionShell({
  title, hint, count, max, dirty, pending, status, onSave, children,
}: {
  title: string;
  hint: string;
  count: number;
  max: number;
  dirty: boolean;
  pending: boolean;
  status: Status;
  onSave: () => void;
  children: React.ReactNode;
}) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
          <p className="mt-0.5 text-[13px] text-muted">{hint}</p>
        </div>
        <span className="shrink-0 pt-0.5 text-xs tabular-nums text-muted">
          {count}/{max}
        </span>
      </div>

      <div className="mt-4">{children}</div>

      <div className="mt-4 flex items-center gap-3">
        <Button size="sm" onClick={onSave} disabled={!dirty || pending}>
          {pending ? 'Saving…' : 'Save'}
        </Button>
        {status?.kind === 'error' && (
          <span role="alert" className="text-[13px] text-red-500">
            {status.message}
          </span>
        )}
        {/* "Saved" only while it is still true — once edited again it is not. */}
        {status?.kind === 'ok' && !dirty && (
          <span role="status" className="text-[13px] text-muted">
            Saved
          </span>
        )}
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Row-based sections (everything except skills)
// ---------------------------------------------------------------------------

function ListSection({
  section, title, hint, columns, blank, initial, addLabel,
}: {
  section: AboutSection;
  title: string;
  hint: string;
  columns: Column[];
  blank: Row;
  initial: Row[];
  addLabel: string;
}) {
  // Rows carry a stable key so taking one out of the middle does not shift
  // focus and half-typed text into its neighbour.
  const nextKey = useRef(0);
  const keyed = (r: Row) => ({ k: `r${nextKey.current++}`, v: r });

  const [rows, setRows] = useState(() => initial.map(keyed));
  const values = rows.map((r) => r.v);
  const snapshot = JSON.stringify(values);
  const { saved, status, pending, save } = useSectionSave(section, JSON.stringify(initial));

  const max = ABOUT_LIMITS[section];

  const update = (k: string, key: string, value: string) =>
    setRows((rs) => rs.map((r) => (r.k === k ? { ...r, v: { ...r.v, [key]: value } } : r)));
  const takeOut = (k: string) => setRows((rs) => rs.filter((r) => r.k !== k));
  const addRow = () => setRows((rs) => [...rs, keyed({ ...blank })]);

  // A row whose text fields are all blank is an unfilled "Add" — skip it
  // rather than rejecting the whole save over an empty line.
  const textKeys = columns.filter((c) => c.kind === 'text' || c.kind === 'url').map((c) => c.key);
  const payload = values.filter((v) => textKeys.some((k) => v[k]?.trim()));

  return (
    <SectionShell
      title={title}
      hint={hint}
      count={rows.length}
      max={max}
      dirty={snapshot !== saved}
      pending={pending}
      status={status}
      onSave={() => save(payload, snapshot)}
    >
      {rows.length === 0 && <p className="text-sm text-muted">Nothing here yet.</p>}

      <ul className="flex flex-col gap-2.5">
        {rows.map((row, i) => (
          <li key={row.k} className="flex flex-wrap items-center gap-2">
            {columns.map((col) => (
              <Cell
                key={col.key}
                col={col}
                row={i + 1}
                value={row.v[col.key] ?? ''}
                onChange={(value) => update(row.k, col.key, value)}
              />
            ))}
            <button
              type="button"
              onClick={() => takeOut(row.k)}
              aria-label={`Remove row ${i + 1}`}
              className="flex h-10 w-10 flex-none items-center justify-center rounded-full
                         text-muted transition-colors hover:bg-ink/5 hover:text-ink"
            >
              <CloseIcon size={16} />
            </button>
          </li>
        ))}
      </ul>

      {rows.length < max && (
        <Button variant="ghost" size="sm" className="mt-3" onClick={addRow}>
          + {addLabel}
        </Button>
      )}
    </SectionShell>
  );
}

function Cell({
  col, row, value, onChange,
}: {
  col: Column;
  row: number;
  value: string;
  onChange: (value: string) => void;
}) {
  const aria = `${col.label}, row ${row}`;

  if (col.kind === 'select') {
    return (
      <div className="w-40 flex-none">
        <Select aria-label={aria} value={value} onChange={(e) => onChange(e.target.value)}>
          {col.options.map((o) => (
            <option key={o} value={o}>
              {label(o)}
            </option>
          ))}
        </Select>
      </div>
    );
  }

  if (col.kind === 'year') {
    return (
      <div className="w-24 flex-none">
        <Input
          aria-label={aria}
          inputMode="numeric"
          placeholder="Since"
          maxLength={4}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
        />
      </div>
    );
  }

  return (
    <div className="min-w-[10rem] flex-1">
      <Input
        aria-label={aria}
        type={col.kind === 'url' ? 'url' : 'text'}
        inputMode={col.kind === 'url' ? 'url' : undefined}
        autoCapitalize={col.kind === 'url' ? 'none' : undefined}
        maxLength={col.max}
        placeholder={col.placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Skills — a flat list, so it gets a chip input instead of rows
// ---------------------------------------------------------------------------

function SkillsSection({ initial }: { initial: string[] }) {
  const [skills, setSkills] = useState(initial);
  const [draft, setDraft] = useState('');
  const snapshot = JSON.stringify(skills);
  const { saved, status, pending, save } = useSectionSave('skills', JSON.stringify(initial));
  const max = ABOUT_LIMITS.skills;

  function commit() {
    const v = draft.trim().replace(/,+$/, '').slice(0, 40);
    setDraft('');
    if (!v || skills.length >= max) return;
    if (skills.some((s) => s.toLowerCase() === v.toLowerCase())) return;
    setSkills((s) => [...s, v]);
  }

  return (
    <SectionShell
      title="Skills"
      hint="Things you can actually do — bake, fix a bike, shoot on film."
      count={skills.length}
      max={max}
      dirty={snapshot !== saved}
      pending={pending}
      status={status}
      onSave={() => save(skills, snapshot)}
    >
      {skills.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {skills.map((s) => (
            <li
              key={s}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-raised
                         py-1 pl-3 pr-1.5 text-sm text-ink"
            >
              {s}
              <button
                type="button"
                onClick={() => setSkills((all) => all.filter((x) => x !== s))}
                aria-label={`Remove ${s}`}
                className="flex h-6 w-6 items-center justify-center rounded-full text-muted
                           hover:bg-ink/10 hover:text-ink"
              >
                <CloseIcon size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {skills.length < max && (
        <Input
          className={skills.length ? 'mt-3' : ''}
          aria-label="Add a skill"
          placeholder="Type a skill, press Enter"
          maxLength={40}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              commit();
            }
          }}
          onBlur={commit}
        />
      )}
    </SectionShell>
  );
}
