/** Mouse grey (gris souris): the logo's ground. The mark on it is black. */
export const LOGO_GROUND = '#9E9E9E';

type MarkProps = {
  size?: number;
  className?: string;
};

/**
 * The kindly mark: a handwritten minuscule k.
 *
 * Two pen movements, the way the letter is actually written — the ascender
 * falls from an entry tick, then one unbroken stroke runs in along the arm and
 * kicks back out into the leg without the pen lifting. Brush weight so it still
 * reads small on a black ground. Strokes inherit `currentColor`.
 */
export function KindlyMark({ size = 32, className }: MarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      role="img"
      aria-label="kindly"
    >
      <g
        stroke="currentColor"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M24.4 7.4C22.3 7.9 21.3 9.2 20.9 11.1C19.6 19.1 18.7 28.4 18.2 38.6" />
        <path d="M34.2 18.2C29 20.7 23.2 24.7 18.9 28.4C23.1 30.2 28.5 33.8 32.8 38.6" />
      </g>
    </svg>
  );
}

/**
 * The logo: the black mark on its mouse-grey tile — the app icon, used the
 * same way everywhere in the UI so the brand never changes colour with the
 * mode.
 */
export function KindlyTile({ size = 40, className }: MarkProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center text-black ${className ?? ''}`}
      style={{ width: size, height: size, borderRadius: size * 0.23, background: LOGO_GROUND }}
    >
      <KindlyMark size={size} />
    </span>
  );
}

/**
 * Mark + wordmark lockup. The wordmark is live text so it stays crisp and
 * remains readable by screen readers.
 */
export function KindlyLogo({ size = 32, className }: MarkProps) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className ?? ''}`}>
      <KindlyMark size={size} />
      <span
        className="font-display font-medium tracking-tight"
        style={{ fontSize: size * 0.82 }}
      >
        kindly
      </span>
    </span>
  );
}
