import type { Metadata, Viewport } from 'next';
import { Archivo, Grenze_Gotisch } from 'next/font/google';
import { cookies } from 'next/headers';
import { env } from '@/server/env';
import { Footer } from '@/ui/footer';
import { Masthead } from '@/ui/masthead';
import './globals.css';

// every page carries its own script nonce, so none can be rendered ahead of time
export const dynamic = 'force-dynamic';

const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo' });
const grenze = Grenze_Gotisch({ subsets: ['latin'], variable: '--font-grenze' });

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(env().APP_URL),
    title: { default: 'aetch', template: '%s · aetch' },
    description: 'Try a tattoo on your own arm, print the stencil, book the chair.',
  };
}

export const viewport: Viewport = { colorScheme: 'light dark', viewportFit: 'cover' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const worn = (await cookies()).get('theme')?.value;
  const theme = worn === 'light' || worn === 'dark' ? worn : 'system';
  return (
    <html
      lang="en"
      data-theme={theme === 'system' ? undefined : theme}
      className={`${archivo.variable} ${grenze.variable}`}
    >
      <body className="max-md:pb-[calc(3rem+env(safe-area-inset-bottom))]">
        <Masthead />
        {children}
        <Footer theme={theme} />
      </body>
    </html>
  );
}
