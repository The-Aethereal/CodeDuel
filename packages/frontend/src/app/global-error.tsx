'use client';

import { OG } from '@/lib/og';

/** Replaces the root layout, so it cannot rely on the stylesheet, fonts or providers having loaded. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" style={{ colorScheme: 'dark' }}>
      <body style={{ margin: 0, background: OG.bg, color: OG.fg, font: '16px/1.55 ui-sans-serif, system-ui, sans-serif' }}>
        <title>CodeDuel is having trouble</title>
        <main style={{ maxWidth: 640, margin: '0 auto', padding: '14vh 24px 48px' }}>
          <svg aria-hidden width="100%" height="28" style={{ display: 'block' }}>
            {Array.from({ length: 12 }, (_, i) => (
              <rect key={i} x={`${(i / 12) * 100}%`} width="7.9%" height="28" fill={i < 7 ? OG.you : OG.cell} />
            ))}
          </svg>
          <h1 style={{ fontSize: 34, lineHeight: 1.1, letterSpacing: '-0.03em', margin: '32px 0 0' }}>CodeDuel could not start</h1>
          <p style={{ color: OG.muted, margin: '14px 0 26px' }}>Something failed before the page could load. Your drafts are still saved in this browser.</p>
          <button type="button" onClick={() => retry()} style={{ font: 'inherit', fontWeight: 600, height: 44, padding: '0 20px', border: 0, background: OG.you, color: OG.bg, cursor: 'pointer' }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
