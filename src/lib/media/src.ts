/**
 * Right-sized photos.
 *
 * Every stored photo can be served at one of these widths (api/media/<id>?w=),
 * resized once and then cached by the CDN. Pages ask for the width a photo is
 * actually shown at, so a 40px avatar downloads a few kilobytes instead of a
 * 1080px original, and a profile grid a few hundred KB instead of megabytes.
 */
export const MEDIA_WIDTHS = [96, 160, 320, 480, 720, 1080, 1440];

/**
 * The URL for a photo shown `cssWidth` pixels wide: enough pixels for sharp
 * phone screens (about 2.5x), rounded up to an allowed width. Anything that
 * isn't one of our stored photos (a local preview, a data: URL) is untouched.
 */
export function sized<T extends string | null | undefined>(url: T, cssWidth: number): T {
  if (!url || !url.startsWith('/api/media/') || url.includes('?')) return url;
  const want = cssWidth * 2.5;
  const w = MEDIA_WIDTHS.find((x) => x >= want) ?? MEDIA_WIDTHS[MEDIA_WIDTHS.length - 1];
  return `${url}?w=${w}` as T;
}
