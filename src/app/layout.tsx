import type { Metadata, Viewport } from 'next';
import './globals.css';
import { StoreProvider } from '@/components/StoreProvider';
import { AppShell } from '@/components/AppShell';

export const metadata: Metadata = {
  title: 'AstraCase — Astronomy Investigations',
  description: 'Solve cosmic mysteries with hands-on simulations. Visual first, math second.',
  manifest: '/manifest.json',
  applicationName: 'AstraCase',
  appleWebApp: {
    capable: true,
    title: 'AstraCase',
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
    <html lang="en">
      <body className="min-h-dvh font-sans antialiased">
        <StoreProvider>
          <AppShell>{children}</AppShell>
        </StoreProvider>
      </body>
    </html>
  );
}
