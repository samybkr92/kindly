/**
 * A song on a post or story: a 30-second preview from Apple's catalogue,
 * with its artwork and a link to the full track. Every field is re-fetched
 * from Apple on the server when a post is made (only the track id comes from
 * the browser), so a post can never point its player at an arbitrary URL.
 */
export interface Song {
  /** Apple's track id. */
  id: string;
  title: string;
  artist: string;
  /** Square cover art, https://*.mzstatic.com. */
  artwork: string;
  /** 30-second preview, https://audio-ssl.itunes.apple.com. */
  preview: string;
  /** The full track on Apple Music. */
  link: string;
}

export const SONG_ID = /^\d{3,15}$/;
export const PREVIEW_URL = /^https:\/\/(audio|v|is\d+)-ssl\.(itunes\.apple\.com|mzstatic\.com)\/[\w./%+?=&~#-]+$/;
export const ARTWORK_URL = /^https:\/\/(is\d*-ssl\.mzstatic\.com|[\w.-]+\.mzstatic\.com)\/[\w./%+?=&~#-]+$/;
export const TRACK_URL = /^https:\/\/music\.apple\.com\/[\w./%+?=&~#-]+$/;

export function isSong(s: unknown): s is Song {
  const v = s as Song;
  return (
    !!v &&
    SONG_ID.test(String(v.id)) &&
    typeof v.title === 'string' &&
    typeof v.artist === 'string' &&
    ARTWORK_URL.test(String(v.artwork)) &&
    PREVIEW_URL.test(String(v.preview)) &&
    TRACK_URL.test(String(v.link))
  );
}
