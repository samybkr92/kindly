/**
 * Spotify track preview.
 *
 * Only ever renders an id extracted from a spotify.com track URL, so a crafted
 * value cannot turn this into an arbitrary iframe pointed at someone else's
 * origin.
 */
export function SpotifyEmbed({ url }: { url: string }) {
  const match = /^https:\/\/open\.spotify\.com\/track\/([A-Za-z0-9]{10,40})/.exec(url);
  if (!match) return null;

  return (
    <iframe
      title="Spotify track"
      src={`https://open.spotify.com/embed/track/${match[1]}`}
      width="100%"
      height="80"
      frameBorder="0"
      loading="lazy"
      allow="clipboard-write; encrypted-media; fullscreen; picture-in-picture"
      className="rounded-xl"
    />
  );
}
