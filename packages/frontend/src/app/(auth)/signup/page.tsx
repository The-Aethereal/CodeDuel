import type { Metadata } from 'next';
import { AuthForm } from '@/features/account/auth-form';
import { ProviderButtons, ProviderError } from '@/features/account/provider-buttons';

export const metadata: Metadata = { title: 'Create account' };

export default function SignupPage() {
  return (
    <>
      <div>
        <h1 className="h1 auth-title">Create your account</h1>
        <p className="auth-lede">You start at 1200, provisional until you have played a few rated duels.</p>
      </div>
      <ProviderError />
      <ProviderButtons />
      <AuthForm kind="signup" />
    </>
  );
}
