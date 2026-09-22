import type { Metadata, Viewport } from 'next';
import { Instrument_Serif, Inter } from 'next/font/google';
import { PWARegister } from '@/components/PWARegister';
import './globals.css';

/**
 * Typography.
 *
 * System sans everywhere is the main reason an interface reads as unstyled —
 * it is the browser default, so it carries no intent. An editorial serif for
 * headings against a tight grotesque for text gives the hierarchy something to
 * work with beyond size alone.
 *
 * next/font self-hosts both at build time: no runtime request to Google, no
 * layout shift, and nothing for a visitor's browser to leak to a third party.
 */
const display = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--k-font-display-loaded',
  display: 'swap',
});

const body = Inter({
  subsets: ['latin'],
  variable: '--k-font-body-loaded',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'kindly',
    template: '%s · kindly',
  },
  description:
    'A profile for who you actually are — your hobbies, your art, your taste, your outlook.',
  applicationName: 'kindly',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'kindly',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [{ url: '/icons/kindly-icon.svg', type: 'image/svg+xml' }],
    apple: [{ url: '/icons/kindly-icon.svg' }],
  },
  // A public profile grid is worth indexing; nothing behind auth is reachable
  // to a crawler anyway.
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: '#0D0C0C',
  width: 'device-width',
  initialScale: 1,
  // Installed as a PWA, but never trap pinch-zoom — that is an accessibility
  // failure, not a polish detail.
  maximumScale: 5,
  userScalable: true,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" className={`${display.variable} ${body.variable}`}>
      <body className="min-h-dvh">
        {children}
        <PWARegister />
      </body>
    </html>
  );
}
