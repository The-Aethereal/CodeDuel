import type { Metadata } from 'next';
import { ForgotPassword } from '@/features/account/reset-password';

export const metadata: Metadata = { title: 'Forgot your password?' };

export default function ForgotPage() {
  return (
    <>
      <h1 className="h1 auth-title">Forgot your password?</h1>
      <ForgotPassword />
    </>
  );
}
