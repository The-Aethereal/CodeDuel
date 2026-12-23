import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AdminGate } from '@/features/admin/admin-gate';

export const metadata: Metadata = { title: 'Admin', robots: { index: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminGate>{children}</AdminGate>;
}
