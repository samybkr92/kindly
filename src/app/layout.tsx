import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { PWARegister } from '@/components/PWARegister';
import './globals.css';

/**
 * Typography.
 *
 * One family, used properly. An earlier pass paired a display serif with a
 * grotesque, but the serif landed on form labels, nav items and usernames —
 * places where it reads as a mistake rather than a choice. A serif earns its
 * place on a heading someone actually reads; it has no business on UI chrome.
 *
 * Hierarchy is carried by weight, size and tracking instead of a second face.
 * next/font self-hosts it at build time: no runtime request to Google, no
 * layout shift, and nothing for a visitor's browser to leak to a third party.
 */
const sans = Inter({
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
    <html lang="en" data-theme="dark" className={sans.variable}>
      <body className="min-h-dvh">
        {children}
        <PWARegister />
      </body>
    </html>
  );
}
