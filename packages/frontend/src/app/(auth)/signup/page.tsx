import type { Metadata } from 'next';
import { AuthForm } from '@/features/account/auth-form';

export const metadata: Metadata = { title: 'Create account' };

export default function SignupPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold tracking-tight">Create your account</h1>
      <p className="mb-5 text-sm text-muted">You start at 1200, provisional until you have played a few rated duels.</p>
      <AuthForm kind="signup" />
    </>
  );
}
