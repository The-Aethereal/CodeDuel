import type { Metadata } from 'next';
import { ResetPassword } from '@/features/account/reset-password';

export const metadata: Metadata = { title: 'Set a new password', robots: { index: false } };

export default function ResetPage() {
  return (
    <>
      <h1 className="h1 auth-title">Set a new password</h1>
      <ResetPassword />
    </>
  );
}
