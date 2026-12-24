import type { Metadata } from 'next';
import { AuthForm } from '@/features/account/auth-form';
import { ProviderButtons, ProviderError } from '@/features/account/provider-buttons';

export const metadata: Metadata = { title: 'Sign in' };

export default function LoginPage() {
  return (
    <>
      <h1 className="h1 auth-title">Sign in</h1>
      <ProviderError />
      <ProviderButtons />
      <AuthForm kind="login" />
    </>
  );
}
