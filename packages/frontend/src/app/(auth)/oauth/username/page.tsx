import type { Metadata } from 'next';
import { ChooseUsername } from '@/features/account/oauth-return';

export const metadata: Metadata = { title: 'Choose a username', robots: { index: false } };

export default function UsernamePage() {
  return (
    <>
      <h1 className="mb-3 text-xl font-semibold tracking-tight">Choose a username</h1>
      <ChooseUsername />
    </>
  );
}
