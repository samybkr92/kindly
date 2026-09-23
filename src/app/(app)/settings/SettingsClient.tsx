'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useFormState } from 'react-dom';
import type { ProfileMini, PublicAchievement, PublicBoard, PublicProfile } from '@/lib/db/dto';
import { setProfileMediaAction, setThemeAction, updateProfileAction } from '@/app/actions/profile';
import {
  createAchievementAction, createBoardAction, deleteAchievementAction,
  deleteBoardAction, unblockUserAction,
} from '@/app/actions/social';
import { signOutAction } from '@/app/actions/auth';
import { LIMITS, type ThemePreset } from '@/lib/validation/schemas';
import { ThemePicker } from '@/components/ThemePicker';
import { MediaUploader } from '@/components/MediaUploader';
import { AboutEditor } from '@/components/about/AboutEditor';
import {
  Avatar, Banner, Button, Card, Empty, Field, Input, SubmitButton, Textarea,
} from '@/components/ui/primitives';

type Tab = 'profile' | 'about' | 'boards' | 'timeline' | 'privacy';
const TABS: Tab[] = ['profile', 'about', 'boards', 'timeline', 'privacy'];

export function SettingsClient({
  profile,
  blocked,
  boards,
  achievements,
  initialTab,
}: {
  profile: PublicProfile;
  blocked: ProfileMini[];
  boards: PublicBoard[];
  achievements: PublicAchievement[];
  /** From ?tab=, so "Edit About" on a profile lands on the right tab. */
  initialTab?: string;
}) {
  const [tab, setTab] = useState<Tab>(
    TABS.includes(initialTab as Tab) ? (initialTab as Tab) : 'profile'
  );

  const tabs: { id: Tab; label: string }[] = [
    { id: 'profile', label: 'Profile' },
    { id: 'about', label: 'About' },
    { id: 'boards', label: 'Boards' },
    { id: 'timeline', label: 'Timeline' },
    { id: 'privacy', label: 'Privacy' },
  ];

  return (
    <>
      <div role="tablist" className="k-no-scrollbar flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm ${
              tab === t.id ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-5">
        {tab === 'profile' && <ProfileTab profile={profile} />}
        {tab === 'about' && <AboutEditor about={profile.about} />}
        {tab === 'boards' && <BoardsTab boards={boards} />}
        {tab === 'timeline' && <TimelineTab achievements={achievements} />}
        {tab === 'privacy' && <PrivacyTab blocked={blocked} />}
      </div>
    </>
  );
}

/** Repaints the app shell (and, through globals.css, <html>) in a mode. */
function paintShell(preset: ThemePreset) {
  const shell = document.querySelector<HTMLElement>('[data-app-theme]');
  if (!shell) return;
  shell.dataset.theme = preset;
  shell.dataset.appTheme = preset;
}

function ProfileTab({ profile }: { profile: PublicProfile }) {
  const [state, formAction] = useFormState(updateProfileAction, null);
  const [theme, setTheme] = useState<ThemePreset>(profile.themePreset);
  const [themeError, setThemeError] = useState<string | null>(null);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [, startTransition] = useTransition();

  // The mode applies on the tap: repaint the shell straight away, then save.
  // The server re-renders the layout in the new mode; on failure, put the old
  // one back.
  function pickTheme(next: ThemePreset) {
    const previous = theme;
    setTheme(next);
    setThemeError(null);
    paintShell(next);
    startTransition(async () => {
      const res = await setThemeAction(next);
      if (!res.ok) {
        setTheme(previous);
        paintShell(previous);
        setThemeError(res.error);
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="k-card p-4 sm:p-5">
        <ThemePicker name="_themePicker" value={theme} onChange={pickTheme} />
        {themeError && <p role="alert" className="mt-2 text-xs text-red-500">{themeError}</p>}
      </section>

      <div className="flex flex-col gap-4">
        <div>
          <p className="text-[13px] font-medium text-muted">Avatar</p>
          <div className="mt-2">
            <MediaUploader
              kind="avatar"
              label="Choose an avatar"
              currentUrl={profile.avatarUrl}
              onUploaded={(r) =>
                startTransition(() => void setProfileMediaAction('avatarUrl', r.url))
              }
            />
          </div>
        </div>

        <div>
          <p className="text-[13px] font-medium text-muted">Banner</p>
          <div className="mt-2">
            <MediaUploader
              kind="banner"
              label="Choose a banner"
              currentUrl={profile.bannerUrl}
              onUploaded={(r) =>
                startTransition(() => void setProfileMediaAction('bannerUrl', r.url))
              }
            />
          </div>
        </div>
      </div>

      <form action={formAction} className="flex flex-col gap-5">
        <Field
          label="Username"
          error={state?.ok === false && state.field === 'username' ? state.error : undefined}
        >
          <Input
            name="username"
            defaultValue={profile.username}
            maxLength={LIMITS.username.max}
            required
          />
        </Field>

        <Field label="Display name">
          <Input
            name="displayName"
            defaultValue={profile.displayName}
            maxLength={LIMITS.displayName.max}
            required
          />
        </Field>

        <div className="flex gap-3">
          <div className="w-32 flex-none">
            <Field label="Pronouns">
              <Input
                name="pronouns"
                defaultValue={profile.pronouns ?? ''}
                maxLength={LIMITS.pronouns}
                placeholder="she/her"
              />
            </Field>
          </div>
          <div className="min-w-0 flex-1">
            <Field label="Location">
              <Input
                name="location"
                defaultValue={profile.location ?? ''}
                maxLength={LIMITS.location}
                placeholder="Algiers"
              />
            </Field>
          </div>
        </div>

        <Field label="Bio" hint={`${bio.length}/${LIMITS.bio}`}>
          <Textarea
            name="bio"
            rows={3}
            maxLength={LIMITS.bio}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
        </Field>

        <Field label="Interests" hint="Comma separated, up to 12.">
          <Input name="tags" defaultValue={profile.tags.join(', ')} />
        </Field>

        {/* The mode is saved by the picker above; it rides along here only so
            this form's save never resets it. */}
        <input type="hidden" name="themePreset" value={theme} />

        {state?.ok && <Banner kind="success">Saved.</Banner>}
        {state && !state.ok && <Banner kind="error">{state.error}</Banner>}

        <SubmitButton pendingLabel="Saving…">Save changes</SubmitButton>
      </form>

      <form action={signOutAction}>
        <Button type="submit" variant="ghost">
          Sign out
        </Button>
      </form>
    </div>
  );
}

function BoardsTab({ boards }: { boards: PublicBoard[] }) {
  const [state, formAction] = useFormState(createBoardAction, null);
  const [, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-5">
      <form action={formAction} className="flex gap-2">
        <Input name="title" placeholder="New board name" maxLength={LIMITS.boardTitle} required />
        <SubmitButton>Create</SubmitButton>
      </form>
      {state && !state.ok && <Banner kind="error">{state.error}</Banner>}

      {boards.length === 0 ? (
        <Empty title="No boards yet" body="Boards group posts into themes — a mood, a project, a year." />
      ) : (
        <Card className="divide-y divide-line">
          {boards.map((b) => (
            <div key={b.id} className="flex items-center gap-3 p-3">
              <Link href={`/b/${b.id}`} className="min-w-0 flex-1">
                <p className="truncate font-display text-sm text-ink">{b.title}</p>
                <p className="text-xs text-muted">{b.postCount} saved</p>
              </Link>
              <button
                type="button"
                className="text-xs text-muted hover:text-red-600"
                onClick={() => {
                  if (!confirm(`Delete "${b.title}"? The posts stay, the board doesn't.`)) return;
                  startTransition(() => void deleteBoardAction(b.id));
                }}
              >
                Delete
              </button>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

function TimelineTab({ achievements }: { achievements: PublicAchievement[] }) {
  const [state, formAction] = useFormState(createAchievementAction, null);
  const [, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-5">
      <form action={formAction} className="flex flex-col gap-3">
        <Field label="Milestone" hint="Not a job title. The year you learned to throw pots.">
          <Input name="title" maxLength={LIMITS.achievementTitle} required />
        </Field>
        <div className="flex gap-2">
          <div className="flex-1">
            <Field label="When">
              <Input name="date" type="date" />
            </Field>
          </div>
          <div className="w-24">
            <Field label="Icon">
              <Input name="icon" maxLength={4} placeholder="🌱" />
            </Field>
          </div>
        </div>
        <Field label="More">
          <Textarea name="description" rows={2} maxLength={LIMITS.achievementDescription} />
        </Field>
        <SubmitButton>Add to timeline</SubmitButton>
      </form>
      {state && !state.ok && <Banner kind="error">{state.error}</Banner>}

      {achievements.length === 0 ? (
        <Empty title="Timeline is empty" />
      ) : (
        <Card className="divide-y divide-line">
          {achievements.map((a) => (
            <div key={a.id} className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-sm text-ink">
                  {a.icon && <span className="mr-1.5">{a.icon}</span>}
                  {a.title}
                </p>
                {a.date && (
                  <p className="text-xs text-muted">
                    {new Date(a.date).toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'long',
                    })}
                  </p>
                )}
              </div>
              <button
                type="button"
                className="text-xs text-muted hover:text-red-600"
                onClick={() => startTransition(() => void deleteAchievementAction(a.id))}
              >
                Remove
              </button>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

function PrivacyTab({ blocked }: { blocked: ProfileMini[] }) {
  const [, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="font-display text-sm text-ink">Blocked accounts</h2>
        <p className="mt-1 text-xs text-muted">
          You and a blocked account can&rsquo;t see each other&rsquo;s posts, profiles or messages,
          and neither of you follows the other. They are never told.
        </p>
      </div>

      {blocked.length === 0 ? (
        <Empty title="Nobody blocked" />
      ) : (
        <Card className="divide-y divide-line">
          {blocked.map((p) => (
            <div key={p.id} className="flex items-center gap-3 p-3">
              <Avatar src={p.avatarUrl} name={p.displayName} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-sm text-ink">{p.displayName}</p>
                <p className="truncate text-xs text-muted">@{p.username}</p>
              </div>
              <button
                type="button"
                className="text-xs text-muted hover:text-ink"
                onClick={() => startTransition(() => void unblockUserAction(p.id))}
              >
                Unblock
              </button>
            </div>
          ))}
        </Card>
      )}

      <p className="text-xs text-muted">
        What we collect and why is written out in the{' '}
        <Link href="/privacy" className="text-ink underline">
          privacy policy
        </Link>
        .
      </p>
    </div>
  );
}
