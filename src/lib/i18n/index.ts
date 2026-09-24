import type { Locale } from '@/lib/validation/schemas';
import { en, type MessageKey } from './en';
import { fr } from './fr';

/**
 * kindly's own words in English and French. The chosen language lives in the
 * k_locale cookie (read on the server, before anything renders) and in the
 * profile (so it follows the account to a new device).
 */

export type { MessageKey };
export type T = (key: MessageKey, vars?: Record<string, string | number>) => string;

export const LOCALE_COOKIE = 'k_locale';

const DICTS: Record<Locale, Record<MessageKey, string>> = { en, fr };

export function asLocale(value: string | null | undefined): Locale {
  return value === 'fr' ? 'fr' : 'en';
}

export function makeT(locale: Locale): T {
  const dict = DICTS[locale] ?? en;
  return (key, vars) => {
    let s: string = dict[key] ?? en[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
    return s;
  };
}
