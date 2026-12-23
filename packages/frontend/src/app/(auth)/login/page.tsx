import type { Metadata } from 'next';
import { AuthForm } from '@/features/account/auth-form';
import { ProviderButtons, ProviderError } from '@/features/account/provider-buttons';

export const metadata: Metadata = { title: 'Sign in' };

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-5 text-xl font-semibold tracking-tight">Sign in</h1>
      <div className="flex flex-col gap-4">
        <ProviderError />
        <ProviderButtons />
        <AuthForm kind="login" />
      </div>
    </>
  );
}
