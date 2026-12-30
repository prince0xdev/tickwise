import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { Providers } from '@/components/providers';
import { connection } from 'next/server';
import { translate } from '@tickwise/core';
import { isDemo } from '@/lib/server/config';
import { requestLocale } from '@/lib/server/locale';
import './globals.css';

const schibsted = localFont({
  variable: '--font-schibsted',
  src: [
    { path: './fonts/schibsted-grotesk-latin-400-normal.woff2', weight: '400' },
    { path: './fonts/schibsted-grotesk-latin-500-normal.woff2', weight: '500' },
    { path: './fonts/schibsted-grotesk-latin-600-normal.woff2', weight: '600' },
    { path: './fonts/schibsted-grotesk-latin-700-normal.woff2', weight: '700' },
    { path: './fonts/schibsted-grotesk-latin-800-normal.woff2', weight: '800' },
    { path: './fonts/schibsted-grotesk-latin-900-normal.woff2', weight: '900' },
  ],
});
const commit = localFont({
  variable: '--font-commit',
  src: [
    { path: './fonts/commit-mono-latin-400-normal.woff2', weight: '400' },
    { path: './fonts/commit-mono-latin-700-normal.woff2', weight: '700' },
  ],
});

export const generateMetadata = async (): Promise<Metadata> => ({
  title: { default: 'Tickwise', template: '%s | Tickwise' },
  description: translate(await requestLocale(), 'Coding time and AI agent work, on a single ruler. Open source and self-hostable.'),
});
export const viewport: Viewport = { themeColor: '#f7f5ee', colorScheme: 'light' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  // The API's address is read when the server starts, not at build time.
  await connection();
  const language = await requestLocale();
  return (
    <html data-scroll-behavior="smooth" lang={language} data-theme="light" className={`light ${schibsted.variable} ${commit.variable}`}>
      <body>
        <Providers language={language} demo={isDemo()} serverDay={new Intl.DateTimeFormat('en-CA').format(new Date())}>{children}</Providers>
      </body>
    </html>
  );
}
