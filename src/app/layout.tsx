import type { Metadata, Viewport } from 'next';
import { Fraunces, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import localFont from 'next/font/local';
import './globals.css';
import { StoreProvider } from '@/components/StoreProvider';
import { AppShell } from '@/components/AppShell';

// Shooting Stars by Misti's Fonts (freeware): https://www.fontspace.com/shooting-stars-font-f16584
const brandFont = localFont({
  src: '../fonts/ShootingStars.ttf',
  weight: '400',
  variable: '--font-brand',
  display: 'swap',
});

const displayFont = Fraunces({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const sansFont = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const monoFont = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: {
    default: 'AddySky — Astronomy Investigations',
    template: '%s · AddySky',
  },
  description: 'Solve cosmic mysteries with hands-on simulations. Visual first, math second.',
  manifest: '/manifest.json',
  applicationName: 'AddySky',
  openGraph: {
    type: 'website',
    siteName: 'AddySky',
    title: 'AddySky — Astronomy Investigations',
    description: 'Solve cosmic mysteries with hands-on orbital, spectral, and exoplanet transit simulations.',
    images: [{ url: '/icons/icon-512.png', width: 512, height: 512, alt: 'AddySky emblem' }],
  },
  twitter: {
    card: 'summary',
    title: 'AddySky — Astronomy Investigations',
    description: 'Solve cosmic mysteries with hands-on simulations. Visual first, math second.',
    images: ['/icons/icon-512.png'],
  },
  appleWebApp: {
    capable: true,
    title: 'AddySky',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon.svg', type: 'image/svg+xml' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }],
  },
  formatDetection: { telephone: false },
  other: { 'mobile-web-app-capable': 'yes' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0B0E17',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${brandFont.variable} ${displayFont.variable} ${sansFont.variable} ${monoFont.variable}`}>
      <body className="min-h-dvh font-sans antialiased">
        <StoreProvider>
          <AppShell>{children}</AppShell>
        </StoreProvider>
      </body>
    </html>
  );
}
