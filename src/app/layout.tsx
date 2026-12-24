import type { Metadata, Viewport } from 'next';
import { env } from '@/server/env';
import './globals.css';

// every page carries its own script nonce, so none can be rendered ahead of time
export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(env().APP_URL),
    title: { default: 'aetch', template: '%s · aetch' },
    description: 'Try a tattoo on your own arm, print the stencil, book the chair.',
  };
}

export const viewport: Viewport = { colorScheme: 'light dark' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
