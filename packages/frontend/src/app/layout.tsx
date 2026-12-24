import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/app-shell';
import { THEME_SCRIPT } from '@/lib/theme-script';
import { DEFAULT_THEME } from '@/lib/themes';
import { siteUrl } from '@/lib/server-env';
import './globals.css';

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

export const viewport: Viewport = { viewportFit: 'cover' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Reading the nonce makes every page render per request, which also keeps SITE_URL a runtime setting.
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html lang="en" data-theme={DEFAULT_THEME} suppressHydrationWarning>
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
