import { Svg, type IconProps } from './icons';

/**
 * Settings and account icons, drawn on the same grid as icons.tsx: 1.6px
 * round strokes, currentColor, slightly open forms.
 */

export function BellIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M6.2 16.4V11a5.8 5.8 0 0 1 11.6 0v5.4l1.6 1.8H4.6z" />
      <path d="M10 20.2a2.2 2.2 0 0 0 4 0" />
    </Svg>
  );
}

export function LockIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="5" y="10.5" width="14" height="10" rx="2.6" />
      <path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" />
    </Svg>
  );
}

export function GlobeIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M3.6 12h16.8M12 3.4c2.4 2.4 3.6 5.3 3.6 8.6s-1.2 6.2-3.6 8.6c-2.4-2.4-3.6-5.3-3.6-8.6S9.6 5.8 12 3.4z" />
    </Svg>
  );
}

export function SpeakerIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M4.5 9.4h3.2L12 5.6v12.8l-4.3-3.8H4.5z" />
      <path d="M15.6 9.2a4 4 0 0 1 0 5.6M18.2 6.6a7.6 7.6 0 0 1 0 10.8" />
    </Svg>
  );
}

export function HelpIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M9.6 9.6a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.1-2.4 3.7" />
      <path d="M12 17.2h.01" strokeWidth={2.4} />
    </Svg>
  );
}

export function FlagIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M5.5 21V4.4M5.5 4.4c3.6-2 6.4 2 10.4 0l2.6-.9v9.6l-2.6.9c-4 2-6.8-2-10.4 0" />
    </Svg>
  );
}

export function InfoIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 11v5.4" />
      <path d="M12 7.8h.01" strokeWidth={2.4} />
    </Svg>
  );
}

export function LogOutIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M14 4.5H7.4A2.4 2.4 0 0 0 5 6.9v10.2a2.4 2.4 0 0 0 2.4 2.4H14" />
      <path d="M10.5 12h9.3M16.6 8.6 20 12l-3.4 3.4" />
    </Svg>
  );
}

export function UserPlusIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="10" cy="8.2" r="3.7" />
      <path d="M3.6 19.8c.7-3.4 3.3-5.4 6.4-5.4 1.5 0 2.9.5 4 1.4M18.2 13.4v6M15.2 16.4h6" />
    </Svg>
  );
}

export function BlockIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="m6 6 12 12" />
    </Svg>
  );
}

export function KeyIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="8" cy="15.5" r="4" />
      <path d="m10.9 12.6 8.6-8.6M16.4 7.1l2.4 2.4M14.2 9.3l1.8 1.8" />
    </Svg>
  );
}

export function DownloadIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 3.8v11.4M7.4 10.8 12 15.4l4.6-4.6M4.6 19.8h14.8" />
    </Svg>
  );
}

export function TrashIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M4.4 6.6h15.2M9.4 6.6V4.6h5.2v2M6.4 6.6l.9 12.2a1.8 1.8 0 0 0 1.8 1.7h5.8a1.8 1.8 0 0 0 1.8-1.7l.9-12.2" />
    </Svg>
  );
}

export function TextSizeIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M3.4 18.4 8 6.2l4.6 12.2M5.1 14.2h5.8M14.2 18.4l3.2-8.4 3.2 8.4M15.3 15.6h4.2" />
    </Svg>
  );
}

export function ChevronRightIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="m9.4 5.6 6.4 6.4-6.4 6.4" />
    </Svg>
  );
}

export function MailIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="3.6" y="5.6" width="16.8" height="12.8" rx="2.6" />
      <path d="m4.4 7.2 7.6 6 7.6-6" />
    </Svg>
  );
}

export function ClockIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 7.4V12l3 2" />
    </Svg>
  );
}

export function AccessibilityIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 7.6h.01" strokeWidth={2.4} />
      <path d="M7.8 10.2 12 11l4.2-.8M12 11v3.2l-2 3.4M12 14.2l2 3.4" />
    </Svg>
  );
}

export function ContrastIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 3.4v17.2a8.6 8.6 0 0 0 0-17.2z" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function BoardsIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="4" y="4" width="7" height="9" rx="2" />
      <rect x="13" y="4" width="7" height="6" rx="2" />
      <rect x="4" y="15" width="7" height="5" rx="2" />
      <rect x="13" y="12" width="7" height="8" rx="2" />
    </Svg>
  );
}

export function TimelineIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M6.5 4v16" />
      <circle cx="6.5" cy="7.5" r="1.8" fill="currentColor" />
      <circle cx="6.5" cy="16.5" r="1.8" fill="currentColor" />
      <path d="M11 7.5h8.5M11 16.5h6" />
    </Svg>
  );
}

export function MusicIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M9 18.2V5.6l11-2.2v12.4" />
      <circle cx="6.4" cy="18.2" r="2.6" />
      <circle cx="17.4" cy="15.8" r="2.6" />
    </Svg>
  );
}

export function SoundOnIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M4.5 9.4h3.2L12 5.6v12.8l-4.3-3.8H4.5z" />
      <path d="M15.6 9.2a4 4 0 0 1 0 5.6M18.2 6.6a7.6 7.6 0 0 1 0 10.8" />
    </Svg>
  );
}

export function SoundOffIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M4.5 9.4h3.2L12 5.6v12.8l-4.3-3.8H4.5z" />
      <path d="m16 9.5 5 5M21 9.5l-5 5" />
    </Svg>
  );
}

export function ChartIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M18 20V10M12 20V4M6 20v-6" />
    </Svg>
  );
}
