'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { LOCALES, type Locale } from '@/lib/validation/schemas';
import { setLocaleAction } from '@/app/actions/settings';
import { useT } from '@/lib/i18n/client';
import { ChoiceGroup, ChoiceRow, Group, Status } from '@/components/settings/parts';

const NAMES: Record<Locale, { native: string; english: string }> = {
  en: { native: 'English', english: 'English' },
  fr: { native: 'Français', english: 'French' },
};

export function LanguageSettings({ current }: { current: Locale }) {
  const t = useT();
  const router = useRouter();
  const [chosen, setChosen] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function pick(locale: Locale) {
    if (locale === chosen) return;
    const before = chosen;
    setChosen(locale);
    setError(null);
    startTransition(async () => {
      const res = await setLocaleAction(locale);
      if (res.ok) router.refresh();
      else {
        setChosen(before);
        setError(res.error);
      }
    });
  }

  return (
    <>
      <Group note={t('lang.intro')}>
        <ChoiceGroup label={t('settings.language')}>
          {LOCALES.map((l) => (
            <ChoiceRow
              key={l}
              lang={l}
              label={NAMES[l].native}
              sub={NAMES[l].native !== NAMES[l].english ? NAMES[l].english : undefined}
              selected={chosen === l}
              onSelect={() => pick(l)}
              disabled={pending}
            />
          ))}
        </ChoiceGroup>
      </Group>
      <Status error={error} />
    </>
  );
}
