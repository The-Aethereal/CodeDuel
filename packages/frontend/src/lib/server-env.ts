import 'server-only';

// Read on every call: the same image runs in different environments, so nothing here may be inlined.
const trim = (s: string) => s.replace(/\/+$/, '');
export const internalApiUrl = () =>
  trim(process.env['INTERNAL_API_URL'] || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000');
export const siteUrl = () => trim(process.env['SITE_URL'] || process.env['NEXT_PUBLIC_SITE_URL'] || 'http://localhost:3000');
