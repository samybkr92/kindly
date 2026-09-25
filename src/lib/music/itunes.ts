import 'server-only';
import { isSong, SONG_ID, type Song } from './types';

/**
 * Apple's public catalogue (the iTunes Search API): search, a single track,
 * and what's popular. No key, no account; responses are cached so a busy
 * picker doesn't hammer it. Anything malformed is dropped, never passed on.
 */

const COUNTRIES = new Set(['us', 'gb', 'fr', 'ca', 'be', 'ch', 'de', 'es', 'it', 'ma', 'tn', 'dz', 'ae', 'sa', 'eg']);

export function storefront(country: string | null | undefined, locale: string): string {
  const c = (country ?? '').toLowerCase();
  if (COUNTRIES.has(c)) return c;
  return locale === 'fr' ? 'fr' : 'us';
}

type Raw = {
  kind?: string;
  trackId?: number;
  trackName?: string;
  artistName?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackViewUrl?: string;
};

function toSong(r: Raw): Song | null {
  if (r.kind !== 'song' || !r.trackId || !r.previewUrl || !r.artworkUrl100) return null;
  const song: Song = {
    id: String(r.trackId),
    title: String(r.trackName ?? '').slice(0, 200),
    artist: String(r.artistName ?? '').slice(0, 200),
    artwork: r.artworkUrl100.replace(/\/\d+x\d+bb\.(jpg|png|webp)$/, '/600x600bb.jpg'),
    preview: r.previewUrl,
    link: String(r.trackViewUrl ?? '').split('&uo=')[0],
  };
  return isSong(song) ? song : null;
}

async function getJson(url: string, revalidate: number): Promise<unknown> {
  const res = await fetch(url, { next: { revalidate }, signal: AbortSignal.timeout(7000) });
  if (!res.ok) throw new Error(`catalogue ${res.status}`);
  return res.json();
}

function songsFrom(data: unknown): Song[] {
  const results = (data as { results?: Raw[] })?.results ?? [];
  const seen = new Set<string>();
  return results.flatMap((r) => {
    const s = toSong(r);
    if (!s || seen.has(s.id)) return [];
    seen.add(s.id);
    return [s];
  });
}

const FALLBACK_POPULAR_IDS = [
  '1122782283',
  '1122773680',
  '829910927',
  '1440841365',
  '1440854486',
  '1592608494',
];

export async function searchSongs(query: string, country: string): Promise<Song[]> {
  const q = query.trim().slice(0, 80);
  if (!q) return popularSongs(country);
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&limit=30&country=${country}`;
  try {
    const results = songsFrom(await getJson(url, 3600));
    if (results.length > 0) return results;
  } catch {
    /* ignore search error and try fallback filtering */
  }
  const popular = await popularSongs(country);
  const filtered = popular.filter(
    (s) => s.title.toLowerCase().includes(q.toLowerCase()) || s.artist.toLowerCase().includes(q.toLowerCase())
  );
  return filtered.length > 0 ? filtered : popular;
}

/**
 * The top songs right now (with previews). Some storefronts (Algeria's, for
 * one) search fine but publish no chart, so this falls back to France's,
 * then the US's.
 */
export async function popularSongs(country: string): Promise<Song[]> {
  for (const c of new Set([country, 'fr', 'us'])) {
    try {
      const feed = (await getJson(`https://itunes.apple.com/${c}/rss/topsongs/limit=30/json`, 6 * 3600).catch(
        () => null
      )) as { feed?: { entry?: { id?: { attributes?: { 'im:id'?: string } } }[] } } | null;
      const ids = (feed?.feed?.entry ?? [])
        .map((e) => e.id?.attributes?.['im:id'] ?? '')
        .filter((id) => SONG_ID.test(id));
      if (!ids.length) continue;
      const songs = songsFrom(
        await getJson(`https://itunes.apple.com/lookup?id=${ids.join(',')}&entity=song&country=${c}`, 6 * 3600)
      );
      const order = new Map(ids.map((id, i) => [id, i]));
      if (songs.length) return songs.sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99));
    } catch {
      continue;
    }
  }

  // Fallback if top songs RSS returns nothing
  try {
    return songsFrom(
      await getJson(`https://itunes.apple.com/lookup?id=${FALLBACK_POPULAR_IDS.join(',')}&entity=song&country=us`, 86400)
    );
  } catch {
    return [];
  }
}

/** One track, straight from Apple — what gets stored on a post or story. */
export async function lookupSong(id: string, country = 'us'): Promise<Song | null> {
  if (!SONG_ID.test(id)) return null;
  for (const c of new Set([country, 'us', 'fr'])) {
    try {
      const [song] = songsFrom(await getJson(`https://itunes.apple.com/lookup?id=${id}&entity=song&country=${c}`, 86400));
      if (song) return song;
    } catch {
      continue;
    }
  }
  return null;
}
