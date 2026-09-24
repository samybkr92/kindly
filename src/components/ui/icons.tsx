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

export type IconProps = {
  size?: number;
  className?: string;
  /** Fill the shape, for active states like a liked heart. */
  filled?: boolean;
};

export function Svg({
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

export function BookmarkIcon({ filled, ...p }: IconProps) {
  return (
    <Svg {...p}>
      <path d="M6.4 4.6h11.2v15.6L12 16.2l-5.6 4V4.6Z" fill={filled ? 'currentColor' : 'none'} />
    </Svg>
  );
}

export function ShareIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 14.6V3.8M8.2 7.4 12 3.6l3.8 3.8" />
      <path d="M7.6 10.4H6.4a1.6 1.6 0 0 0-1.6 1.6v6.8a1.6 1.6 0 0 0 1.6 1.6h11.2a1.6 1.6 0 0 0 1.6-1.6V12a1.6 1.6 0 0 0-1.6-1.6h-1.2" />
    </Svg>
  );
}

export function PhoneIcon({ filled, ...p }: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M6.6 3.6h2.6l1.4 4-2 1.3a11.6 11.6 0 0 0 6.5 6.5l1.3-2 4 1.4v2.6a2 2 0 0 1-2.2 2A16.6 16.6 0 0 1 4.6 5.8a2 2 0 0 1 2-2.2Z"
        fill={filled ? 'currentColor' : 'none'}
      />
    </Svg>
  );
}

export function VideoIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="2.8" y="6" width="13" height="12" rx="3" />
      <path d="m15.8 10.4 5.4-3.2v9.6l-5.4-3.2" />
    </Svg>
  );
}

export function MicIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.4 11a6.6 6.6 0 0 0 13.2 0M12 17.6v3.2" />
    </Svg>
  );
}

export function MicOffIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M15 9.4V6a3 3 0 0 0-5.8-1M9 9v2a3 3 0 0 0 4.8 2.4M5.4 11a6.6 6.6 0 0 0 10.8 5.1M18.6 11a6.5 6.5 0 0 1-.5 2.5M12 17.6v3.2M3.6 3.6l16.8 16.8" />
    </Svg>
  );
}

export function CameraOffIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M10 6h2.8a3 3 0 0 1 3 3v1.4l5.4-3.2v9.6l-2.6-1.5M15.8 15v0a3 3 0 0 1-3 3H5.8a3 3 0 0 1-3-3V9a3 3 0 0 1 2.4-2.9M3.6 3.6l16.8 16.8" />
    </Svg>
  );
}

export function PaperclipIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="m20 11.6-7.8 7.8a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8" />
    </Svg>
  );
}

export function PaletteIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 3.4a8.6 8.6 0 0 0 0 17.2c1.2 0 1.8-.9 1.8-1.8 0-1.3-1.2-1.6-1.2-2.8 0-1 .8-1.6 1.8-1.6h2a4.2 4.2 0 0 0 4.2-4.2C20.6 6.6 16.8 3.4 12 3.4Z" />
      <circle cx="7.8" cy="11.4" r="1.1" />
      <circle cx="10.4" cy="7.4" r="1.1" />
      <circle cx="15" cy="7.6" r="1.1" />
    </Svg>
  );
}

export function SendIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 19.4V5.2M6.2 10.8 12 5l5.8 5.8" />
    </Svg>
  );
}

export function CopyIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="8.4" y="8.4" width="11.6" height="11.6" rx="2.6" />
      <path d="M15.6 8.4V6.6A2.6 2.6 0 0 0 13 4H6.6A2.6 2.6 0 0 0 4 6.6V13a2.6 2.6 0 0 0 2.6 2.6h1.8" />
    </Svg>
  );
}

export function UndoIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M9 14.4 4.4 9.8 9 5.2" />
      <path d="M4.6 9.8h9.6a5.4 5.4 0 0 1 0 10.8H11" />
    </Svg>
  );
}

export function ChevronDownIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="m6 9.4 6 6 6-6" />
    </Svg>
  );
}

export function RotateIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M19.4 11.6A7.4 7.4 0 1 1 17 6.2" />
      <path d="M19.6 3.8v4.4h-4.4" />
    </Svg>
  );
}

export function FlipIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 3.4v17.2" strokeDasharray="2 2.4" />
      <path d="M9 6.4 3.6 17.6H9V6.4ZM15 6.4l5.4 11.2H15V6.4Z" />
    </Svg>
  );
}

export function FocusIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="3" />
      <path d="M4 8.4V6.2A2.2 2.2 0 0 1 6.2 4h2.2M15.6 4h2.2A2.2 2.2 0 0 1 20 6.2v2.2M20 15.6v2.2a2.2 2.2 0 0 1-2.2 2.2h-2.2M8.4 20H6.2A2.2 2.2 0 0 1 4 17.8v-2.2" />
    </Svg>
  );
}

export function CropIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M6.6 2.8v12.4a2.2 2.2 0 0 0 2.2 2.2h12.4" />
      <path d="M2.8 6.6h12.4a2.2 2.2 0 0 1 2.2 2.2v12.4" />
    </Svg>
  );
}

export function SparkleIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 3.2c.5 4.4 2.4 6.3 6.8 6.8-4.4.5-6.3 2.4-6.8 6.8-.5-4.4-2.4-6.3-6.8-6.8 4.4-.5 6.3-2.4 6.8-6.8Z" />
      <path d="M18.6 15.6c.2 1.6.9 2.3 2.4 2.4-1.5.2-2.2.9-2.4 2.4-.2-1.5-.9-2.2-2.4-2.4 1.5-.1 2.2-.8 2.4-2.4Z" />
    </Svg>
  );
}

export function PinIcon({ filled, ...p }: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M14.6 3.6 20.4 9.4l-2.6.9-3.3 3.3-.3 4.2-1.6 1.6-3.9-3.9L4.6 19.4M8.7 15.5l-3.9-3.9 1.6-1.6 4.2-.3 3.3-3.3.9-2.8Z"
        fill={filled ? 'currentColor' : 'none'}
      />
    </Svg>
  );
}
