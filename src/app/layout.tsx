import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import localFont from 'next/font/local';
import { PWARegister } from '@/components/PWARegister';
import { PREFS_SCRIPT } from '@/lib/client/prefs';
import './globals.css';
import './extras.css';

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

/**
 * Figures: 0-9 only, from Inter. Jakarta's own digits are wide circles drawn
 * lighter than its letters, so counts, times and captions with numbers looked
 * thin and out of place. This 7KB subset sits first in the stack and covers
 * nothing but the ten digits (unicode-range), so every other character is
 * still Jakarta.
 */
const figures = localFont({
  src: './fonts/kindly-figures.woff2',
  variable: '--k-font-figures',
  weight: '300 800',
  display: 'swap',
  declarations: [{ prop: 'unicode-range', value: 'U+0030-0039' }],
  adjustFontFallback: false,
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
  // PNG and ICO first: Safari (tabs) and iOS (home screen) don't use SVG
  // icons, so with only an SVG they kept showing an old cached "k". The SVG
  // stays for browsers that prefer it.
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '16x16 32x32 48x48' },
      { url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/favicon-16.png', sizes: '16x16', type: 'image/png' },
      { url: '/icons/kindly-swirl.svg', type: 'image/svg+xml' },
    ],
    shortcut: ['/favicon.ico'],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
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
    // The head script sets text size, motion, contrast and language on <html>
    // before anything paints, so React finds attributes it did not render.
    <html lang="en" data-theme="dark" className={`${sans.variable} ${figures.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFS_SCRIPT }} />
      </head>
      <body className="min-h-dvh">
        {children}
        <PWARegister />
      </body>
    </html>
  );
}
