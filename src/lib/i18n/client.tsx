'use client';

import { createContext, useContext, useEffect, useMemo } from 'react';
import type { Locale } from '@/lib/validation/schemas';
import { LOCALE_COOKIE, makeT, type T } from './index';

const Ctx = createContext<{ locale: Locale; t: T }>({ locale: 'en', t: makeT('en') });

/**
 * Hands the viewer's language to client components. `remember` writes the
 * cookie when the server only knew the language from the profile (a new
 * device), so the next page renders in it straight away.
 */
export function I18nProvider({
  locale,
  remember = false,
  children,
}: {
  locale: Locale;
  remember?: boolean;
  children: React.ReactNode;
}) {
  const value = useMemo(() => ({ locale, t: makeT(locale) }), [locale]);
  useEffect(() => {
    document.documentElement.lang = locale;
    if (remember) document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
  }, [locale, remember]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useT(): T {
  return useContext(Ctx).t;
}

export function useLocale(): Locale {
  return useContext(Ctx).locale;
}
