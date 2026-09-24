'use client';

import { useTransition } from 'react';
import { useFormState } from 'react-dom';
import type { PublicAchievement } from '@/lib/db/dto';
import { createAchievementAction, deleteAchievementAction } from '@/app/actions/social';
import { LIMITS } from '@/lib/validation/schemas';
import { Banner, Card, Empty, Field, Input, SubmitButton, Textarea } from '@/components/ui/primitives';

export function TimelineEditor({ achievements }: { achievements: PublicAchievement[] }) {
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
