import { NextResponse, type NextRequest } from 'next/server';

const dev = process.env.NODE_ENV !== 'production';

/** Origins the page may talk to. An empty API URL means the reverse proxy serves both from one origin. */
function connectSources(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
  // CSP3 lets 'self' cover same-origin WebSockets, but older Safari does not. The site's own address
  // comes from configuration, never from the Host header, which a client controls.
  const target = configured || process.env['SITE_URL'] || process.env['NEXT_PUBLIC_SITE_URL'];
  const sources = ["'self'"];
  if (target && URL.canParse(target)) {
    const { origin, host, protocol } = new URL(target);
    sources.push(origin, `${protocol === 'https:' ? 'wss' : 'ws'}://${host}`);
  }
  if (dev) sources.push('ws:');
  return sources.join(' ');
}

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = [
    "default-src 'self'",
    // 'strict-dynamic' lets the nonced app bundle load its chunks and Monaco's loader, and nothing else.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src ${connectSources()}`,
    // Monaco starts its language services from blob: wrappers around same-origin scripts.
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');

  // Next reads the nonce from the request's CSP header and stamps it on its own scripts.
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: '/((?!_next/static|_next/image|monaco|fonts|images|icon|apple-icon|favicon.ico).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
