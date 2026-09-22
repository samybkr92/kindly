type MarkProps = {
  size?: number;
  className?: string;
};

/**
 * The kindly mark: a constructed lowercase k.
 *
 * Three strokes meeting at one junction, round caps. Geometric rather than
 * handwritten, so it stays legible at 22px and reads as a brand rather than a
 * signature. Strokes inherit `currentColor`, so the same mark works as light
 * ink on black and as black ink on a light preset.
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
      <g stroke="currentColor" strokeWidth="4.2" strokeLinecap="round">
        <path d="M17 10V38" />
        <path d="M33.5 15.5 19 27" />
        <path d="M23 27.5 33.5 38" />
      </g>
    </svg>
  );
}

/**
 * The mark on its black tile — the app icon, for use inside the UI.
 */
export function KindlyTile({ size = 40, className }: MarkProps) {
  return (
    <span
      className={`inline-flex items-center justify-center bg-black text-[#F5F2EE] ${className ?? ''}`}
      style={{ width: size, height: size, borderRadius: size * 0.23 }}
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
