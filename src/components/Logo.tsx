/** Mouse grey (gris souris): the logo's ground. The motif on it is black. */
export const LOGO_GROUND = '#9E9E9E';

/**
 * The tile: a superellipse (n = 4) in a 100 box — flat sides, soft corners.
 * One cubic per quadrant, handles solved so each corner passes through the
 * true superellipse's corner point.
 */
export const TILE_PATH = 'M50 0C95.4 0 100 4.6 100 50S95.4 100 50 100 0 95.4 0 50 4.6 0 50 0Z';

/**
 * The motif, "Embrace": two liquid drops curled round each other, with an S
 * of negative space between them, set at 45° so it reads as a swirl rather
 * than a letter. Generated, not drawn: each drop is a tapering stroke along a
 * curved spine, traced from a signed-distance field and smoothed to cubics.
 */
export const MOTIF_PATH =
  'M75.92 37.92C76.4 38.33 76.9 38.71 77.35 39.16C78.99 40.85 80.63 42.53 82.16 44.31C82.32 44.5 82.36 44.76 82.38 45C82.4 45.18 82.36 45.36 82.28 45.52C82.17 45.72 82.02 45.89 81.85 46.03C81.73 46.13 81.57 46.19 81.42 46.22C81.24 46.25 81.06 46.25 80.88 46.22C80.73 46.19 80.58 46.12 80.45 46.03C78.6 44.66 76.88 43.13 74.97 41.85C73.39 40.79 71.74 39.83 70.01 39.02C68.47 38.3 66.86 37.7 65.21 37.28C63.85 36.94 62.44 36.76 61.03 36.74C59.82 36.72 58.59 36.87 57.4 37.15C56.3 37.41 55.24 37.83 54.24 38.35C53.18 38.91 52.18 39.59 51.27 40.37C50.21 41.27 49.24 42.29 48.36 43.38C47.42 44.53 46.52 45.75 45.82 47.07C44.86 48.89 44.26 50.88 43.4 52.74C43.14 53.29 42.83 53.82 42.46 54.29C41.95 54.92 41.4 55.53 40.76 56.03C40.11 56.54 39.37 56.95 38.6 57.29C37.99 57.57 37.34 57.74 36.68 57.86C36.07 57.97 35.45 58.02 34.83 58C34.18 57.98 33.53 57.9 32.9 57.75C32.27 57.6 31.65 57.39 31.06 57.1C30.45 56.81 29.87 56.45 29.33 56.03C28.81 55.62 28.33 55.15 27.91 54.64C27.48 54.12 27.11 53.55 26.8 52.95C26.51 52.38 26.26 51.77 26.11 51.15C25.92 50.33 25.79 49.5 25.8 48.66C25.81 47.8 25.94 46.94 26.18 46.12C26.43 45.29 26.8 44.5 27.26 43.77C27.69 43.08 28.22 42.45 28.83 41.91C30.63 40.28 32.53 38.75 34.45 37.25C36.21 35.89 37.97 34.49 39.86 33.32C41.63 32.23 43.49 31.25 45.42 30.47C47.13 29.78 48.92 29.24 50.74 28.93C52.73 28.6 54.78 28.43 56.8 28.56C58.75 28.68 60.68 29.1 62.55 29.66C64.29 30.19 65.97 30.95 67.58 31.8C69.24 32.68 70.81 33.73 72.32 34.84C73.59 35.78 74.72 36.89 75.92 37.92Z M69.92 43.44C70.42 43.78 70.91 44.13 71.34 44.55C71.81 45.01 72.24 45.52 72.62 46.07C72.97 46.58 73.26 47.12 73.49 47.69C73.74 48.31 73.94 48.96 74.06 49.62C74.17 50.22 74.22 50.84 74.2 51.46C74.18 52.11 74.1 52.76 73.95 53.39C73.8 54.02 73.58 54.64 73.3 55.23C73.04 55.78 72.73 56.3 72.36 56.79C71.96 57.31 71.51 57.8 71.01 58.24C69.29 59.75 67.53 61.21 65.72 62.61C63.9 64.02 62.09 65.46 60.14 66.68C58.37 67.78 56.51 68.75 54.58 69.53C52.83 70.23 51.01 70.77 49.15 71.09C47.37 71.41 45.53 71.36 43.72 71.44C43.39 71.46 43.05 71.44 42.73 71.39C41.04 71.1 39.32 70.92 37.68 70.42C35.93 69.89 34.24 69.16 32.62 68.31C30.89 67.4 29.25 66.33 27.68 65.16C25.97 63.88 24.35 62.47 22.81 60.99C21.11 59.37 19.55 57.6 17.98 55.86C17.82 55.69 17.69 55.48 17.65 55.25C17.6 55 17.63 54.72 17.72 54.48C17.8 54.28 17.96 54.09 18.15 53.97C18.35 53.84 18.6 53.77 18.84 53.75C19.01 53.74 19.21 53.76 19.35 53.86C21.29 55.23 23.06 56.83 25.03 58.15C26.61 59.21 28.27 60.17 29.99 60.98C31.48 61.68 33.04 62.26 34.64 62.67C36.03 63.03 37.48 63.22 38.91 63.27C40.08 63.3 41.26 63.17 42.39 62.9C43.56 62.63 44.7 62.2 45.76 61.65C46.82 61.1 47.82 60.4 48.73 59.63C49.74 58.78 50.67 57.82 51.5 56.8C52.49 55.58 53.44 54.31 54.18 52.93C55.29 50.85 55.99 48.57 57.04 46.45C57.31 45.92 57.7 45.46 58.11 45.02C58.56 44.54 59.07 44.11 59.59 43.71C59.95 43.43 60.35 43.21 60.76 43C61.18 42.79 61.62 42.57 62.08 42.45C62.95 42.23 63.84 42.02 64.74 42C65.61 41.97 66.49 42.14 67.35 42.31C67.82 42.41 68.28 42.6 68.73 42.8C69.14 42.98 69.54 43.19 69.92 43.44Z';

type MarkProps = {
  size?: number;
  className?: string;
};

/** The motif alone, in currentColor. */
export function KindlyMark({ size = 32, className }: MarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
      role="img"
      aria-label="kindly"
    >
      <path d={MOTIF_PATH} fill="currentColor" />
    </svg>
  );
}

/**
 * The logo: the black motif on its mouse-grey tile — the app icon, used the
 * same way everywhere in the UI so the brand never changes with the mode.
 */
export function KindlyTile({ size = 40, className }: MarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`shrink-0 ${className ?? ''}`}
      role="img"
      aria-label="kindly"
    >
      <path d={TILE_PATH} fill={LOGO_GROUND} />
      <path d={MOTIF_PATH} fill="#000" />
    </svg>
  );
}

/**
 * Tile + wordmark lockup. The wordmark is live text so it stays crisp and
 * remains readable by screen readers.
 */
export function KindlyLogo({ size = 32, className }: MarkProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ''}`}>
      <KindlyTile size={size} />
      <span className="font-display font-bold tracking-tight" style={{ fontSize: size * 0.72 }}>
        kindly
      </span>
    </span>
  );
}
