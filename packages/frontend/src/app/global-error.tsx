'use client';

/** Replaces the root layout, so it cannot rely on the stylesheet, fonts or providers having loaded. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#0e1113', color: '#dfe5e8', font: '14px/1.6 ui-sans-serif, system-ui, sans-serif' }}>
        <title>CodeDuel is having trouble</title>
        <main style={{ maxWidth: 520, padding: '72px 24px' }}>
          <h1 style={{ fontSize: 18, margin: 0 }}>CodeDuel could not start</h1>
          <p style={{ color: '#9da9b0' }}>Something failed before the page could load. Your drafts are still saved in this browser.</p>
          <button type="button" onClick={() => retry()} style={{ font: 'inherit', height: 32, padding: '0 12px', borderRadius: 5, border: 0, background: '#7cc3cf', color: '#0b1214', cursor: 'pointer' }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
