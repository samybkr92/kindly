import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { PWARegister } from '@/components/PWARegister';
import './globals.css';

/**
 * Typography: Plus Jakarta Sans, one family throughout.
 *
 * Inter was clean but anonymous — the default of half the web, so the app had
 * no voice of its own. Jakarta keeps a grotesque's clarity at UI sizes (open
 * apertures, a generous x-height) but its rounder, slightly geometric shapes
 * and confident bolds give headings and the wordmark character. Serifs were
 * tried and rejected earlier; this stays sans everywhere.
 *
 * Hierarchy is carried by weight, size and tracking, not a second face. It is
 * a variable font, so every weight from 400 to 800 costs one file. next/font
 * self-hosts it at build time: no runtime request to Google, no layout shift.
 */
const sans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--k-font-sans',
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
    icon: [{ url: '/icons/kindly-swirl.svg', type: 'image/svg+xml' }],
    apple: [{ url: '/icons/kindly-swirl.svg' }],
  },
  // A public profile grid is worth indexing; nothing behind auth is reachable
  // to a crawler anyway.
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: '#000000',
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
    <html lang="en" data-theme="dark" className={sans.variable}>
      <body className="min-h-dvh">
        {children}
        <PWARegister />
      </body>
    </html>
  );
}
