import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/app-shell';
import { THEME_SCRIPT } from '@/lib/theme-script';
import { siteUrl } from '@/lib/server-env';
import './globals.css';

const sans = localFont({ src: '../assets/fonts/GeistVF.woff', variable: '--font-geist-sans', weight: '100 900' });
const mono = localFont({ src: '../assets/fonts/GeistMonoVF.woff', variable: '--font-geist-mono', weight: '100 900' });

const description = 'Live 1v1 programming duels. Two people, one problem, and the first accepted solution wins.';

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: 'CodeDuel', template: '%s | CodeDuel' },
    description,
    applicationName: 'CodeDuel',
    openGraph: { siteName: 'CodeDuel', type: 'website', title: 'CodeDuel', description },
    twitter: { card: 'summary_large_image' },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#0e1113' },
    { media: '(prefers-color-scheme: light)', color: '#f3f5f6' },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Reading the nonce makes every page render per request, which also keeps SITE_URL a runtime setting.
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html lang="en" data-theme="dark" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        {/* Browsers hide nonces from scripts, so React would otherwise report a mismatch. */}
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
