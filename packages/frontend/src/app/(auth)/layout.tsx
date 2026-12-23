import { Suspense, type ReactNode } from 'react';
import { Fencers } from '@/components/fencers';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="page grid flex-1 items-start gap-x-16 pt-10 md:grid-cols-[340px_minmax(0,1fr)] md:pt-20">
      <div>
        <Suspense>{children}</Suspense>
      </div>
      <div className="hidden overflow-hidden pt-14 md:block">
        <Fencers still className="text-[9px] opacity-70 lg:text-[11px]" />
        <div className="w-[72ch] max-w-full border-t border-line-strong" />
      </div>
    </div>
  );
}
