/**
 * Icon set.
 *
 * Drawn to sit with the handwritten mark: 1.6px strokes, round caps and joins,
 * slightly open forms rather than geometric ones. Everything inherits
 * currentColor so icons pick up the active theme preset.
 *
 * These replaced text glyphs (⌂ ◎ ＋ ✉ ♡ ⇄ 💬). Glyphs render differently on
 * every platform, cannot be sized or aligned reliably, and emoji ignore text
 * colour entirely — which is why they looked out of place.
 */

type IconProps = {
  size?: number;
  className?: string;
  /** Fill the shape, for active states like a liked heart. */
  filled?: boolean;
};

function Svg({
  size = 22,
  className,
  children,
}: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function HomeIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M3.4 10.4 12 3.6l8.6 6.8" />
      <path d="M5.4 9.2V19a1.4 1.4 0 0 0 1.4 1.4h10.4a1.4 1.4 0 0 0 1.4-1.4V9.2" />
      <path d="M9.6 20.4v-5.6h4.8v5.6" />
    </Svg>
  );
}

export function CompassIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M15.4 8.6 13.6 13.6 8.6 15.4 10.4 10.4Z" />
    </Svg>
  );
}

export function PlusIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" />
      <path d="M12 8.4v7.2M8.4 12h7.2" />
    </Svg>
  );
}

export function MessageIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M20.4 11.4c0 4.1-3.8 7.4-8.4 7.4a9.7 9.7 0 0 1-2.6-.35L4.8 20.4l1.2-3.4A7 7 0 0 1 3.6 11.4C3.6 7.3 7.4 4 12 4s8.4 3.3 8.4 7.4Z" />
    </Svg>
  );
}

export function PersonIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="8.4" r="3.8" />
      <path d="M4.8 20.4c.9-3.7 3.8-5.8 7.2-5.8s6.3 2.1 7.2 5.8" />
    </Svg>
  );
}

export function HeartIcon({ filled, ...p }: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M12 20.2S3.8 15.6 3.8 9.9A4.3 4.3 0 0 1 12 7.8a4.3 4.3 0 0 1 8.2 2.1c0 5.7-8.2 10.3-8.2 10.3Z"
        fill={filled ? 'currentColor' : 'none'}
      />
    </Svg>
  );
}

export function RepostIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M4.4 9.2V8a2.4 2.4 0 0 1 2.4-2.4h10" />
      <path d="M13.6 2.8 16.8 5.6l-3.2 2.8" />
      <path d="M19.6 14.8V16a2.4 2.4 0 0 1-2.4 2.4h-10" />
      <path d="M10.4 21.2 7.2 18.4l3.2-2.8" />
    </Svg>
  );
}

export function CommentIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M20.4 11.8c0 3.9-3.8 7-8.4 7a9.9 9.9 0 0 1-3-.45L5 20.2l.9-3.1a6.7 6.7 0 0 1-2.3-5c0-3.9 3.8-7.1 8.4-7.1s8.4 3.2 8.4 7.1Z" />
    </Svg>
  );
}

export function BackIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M14.8 5.2 8 12l6.8 6.8" />
    </Svg>
  );
}

export function MoreIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="5.6" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="18.4" cy="12" r="1.3" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function CloseIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M6.4 6.4 17.6 17.6M17.6 6.4 6.4 17.6" />
    </Svg>
  );
}

export function SearchIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="10.8" cy="10.8" r="6.6" />
      <path d="m15.6 15.6 4.4 4.4" />
    </Svg>
  );
}

export function SettingsIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 3.2v2.1M12 18.7v2.1M20.8 12h-2.1M5.3 12H3.2M18.2 5.8l-1.5 1.5M7.3 16.7l-1.5 1.5M18.2 18.2l-1.5-1.5M7.3 7.3 5.8 5.8" />
    </Svg>
  );
}

export function CheckIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M5 12.6 9.6 17 19 7.4" strokeWidth={2.4} />
    </Svg>
  );
}

export function ImageIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="3.4" y="4.4" width="17.2" height="15.2" rx="2.6" />
      <circle cx="9" cy="9.8" r="1.7" />
      <path d="m20.2 15.6-4.6-4.4-9.8 8.2" />
    </Svg>
  );
}

export function PlayIcon({ filled = true, ...p }: IconProps) {
  return (
    <Svg {...p}>
      <path d="M8 5.6v12.8a.8.8 0 0 0 1.2.7l10-6.4a.8.8 0 0 0 0-1.4l-10-6.4A.8.8 0 0 0 8 5.6Z" fill={filled ? 'currentColor' : 'none'} />
    </Svg>
  );
}

export function MoonIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M19.6 14.6A8 8 0 0 1 9.4 4.4a8 8 0 1 0 10.2 10.2Z" />
    </Svg>
  );
}

export function SunIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="3.8" />
      <path d="M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1M5.5 5.5 7 7M17 17l1.5 1.5M5.5 18.5 7 17M17 7l1.5-1.5" />
    </Svg>
  );
}

export function DropletIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 3.2s-6.4 6.9-6.4 11.2a6.4 6.4 0 0 0 12.8 0C18.4 10.1 12 3.2 12 3.2Z" />
      <path d="M9.2 15.2a2.9 2.9 0 0 0 2.6 2.6" />
    </Svg>
  );
}

export function SlidersIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M4 7h9.5M17.5 7H20M4 17h2.5M10.5 17H20" />
      <circle cx="15.5" cy="7" r="2" />
      <circle cx="8.5" cy="17" r="2" />
    </Svg>
  );
}
