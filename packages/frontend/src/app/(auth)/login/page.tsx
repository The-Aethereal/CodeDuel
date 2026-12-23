import type { Metadata } from 'next';
import { AuthForm } from '@/features/account/auth-form';

export const metadata: Metadata = { title: 'Sign in' };

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-5 text-xl font-semibold tracking-tight">Sign in</h1>
      <AuthForm kind="login" />
    </>
  );
}
