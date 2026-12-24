import type { Metadata } from 'next';
import { ChooseUsername } from '@/features/account/oauth-return';

export const metadata: Metadata = { title: 'Choose a username', robots: { index: false } };

export default function UsernamePage() {
  return (
    <>
      <h1 className="h1 auth-title">Choose a username</h1>
      <ChooseUsername />
    </>
  );
}
