import type { Metadata } from 'next';
import { ProfileView } from '@/features/profile/profile-view';

type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const name = decodeURIComponent((await params).username);
  return { title: name, description: `Rating, duels and solved problems of ${name}.` };
}

export default async function ProfilePage({ params }: Props) {
  return <ProfileView username={decodeURIComponent((await params).username)} />;
}
