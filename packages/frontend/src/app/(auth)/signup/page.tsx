import type { Metadata } from 'next';
import { AuthForm } from '@/features/account/auth-form';
import { ProviderButtons, ProviderError } from '@/features/account/provider-buttons';

export const metadata: Metadata = { title: 'Create account' };

export default function SignupPage() {
  return (
    <>
      <div>
        <h1 className="h1 auth-title">Create your account</h1>
        <p className="auth-lede">Free, and done in a minute. Next you solve one easy problem, and then you play your first duel.</p>
      </div>
      <ProviderError />
      <ProviderButtons />
      <AuthForm kind="signup" />
    </>
  );
}
