import type { Metadata } from 'next';
import { AuthForm } from '@/features/account/auth-form';
import { ProviderButtons, ProviderError } from '@/features/account/provider-buttons';

export const metadata: Metadata = { title: 'Create account' };

export default function SignupPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold tracking-tight">Create your account</h1>
      <p className="mb-5 text-sm text-muted">You start at 1200, provisional until you have played a few rated duels.</p>
      <div className="flex flex-col gap-4">
        <ProviderError />
        <ProviderButtons />
        <AuthForm kind="signup" />
      </div>
    </>
  );
}
