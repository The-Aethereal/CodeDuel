import type { NextConfig } from 'next';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadEnvFile } from 'node:process';

const root = join(import.meta.dirname, '../..');

// Local development keeps one .env at the repo root for every package. Variables that are already
// set win, so container builds that pass NEXT_PUBLIC_* as build arguments are unaffected.
const envFile = join(root, '.env');
if (existsSync(envFile)) loadEnvFile(envFile);

const dev = process.env.NODE_ENV !== 'production';

const config: NextConfig = {
  transpilePackages: ['@codeduel/shared'],
  output: 'standalone',
  outputFileTracingRoot: root,
  turbopack: { root },
  poweredByHeader: false,
  reactStrictMode: true,
  agentRules: false,
  devIndicators: false,
  experimental: { optimizePackageImports: ['@phosphor-icons/react', 'motion'] },
  // The Content-Security-Policy carries a per-request nonce and is set in src/proxy.ts.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
          ...(dev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }]),
        ],
      },
      {
        source: '/fonts/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=31536000' }],
      },
      {
        source: '/monaco/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
      },
    ];
  },
  async redirects() {
    return [
      { source: '/profile/:username', destination: '/u/:username', permanent: true },
      { source: '/duels/:code/summary', destination: '/duels/:code/recap', permanent: true },
      { source: '/admin/testcases/:path*', destination: '/admin/problems', permanent: true },
    ];
  },
};

export default config;
