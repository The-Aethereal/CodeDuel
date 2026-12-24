import { Suspense, type ReactNode } from 'react';
import { AuthScene } from '@/features/account/auth-scene';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="page">
      <AuthScene>
        <Suspense>{children}</Suspense>
      </AuthScene>
    </div>
  );
}
