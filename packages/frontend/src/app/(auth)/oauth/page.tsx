import type { Metadata } from 'next';
import { OAuthReturn } from '@/features/account/oauth-return';

export const metadata: Metadata = { title: 'Signing in', robots: { index: false } };

export default function OAuthPage() {
  return <OAuthReturn />;
}
