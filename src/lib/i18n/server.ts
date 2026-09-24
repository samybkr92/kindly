import 'server-only';
import { cookies } from 'next/headers';
import type { Locale } from '@/lib/validation/schemas';
import { LOCALE_COOKIE, asLocale, makeT, type T } from './index';

/** The viewer's language, from the cookie set in Settings → Language. */
export function getViewerLocale(): Locale {
  return asLocale(cookies().get(LOCALE_COOKIE)?.value);
}

export function getT(): T {
  return makeT(getViewerLocale());
}
