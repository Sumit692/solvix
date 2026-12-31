import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import HomeClient from './home-client';
import { getVerifiedSession } from '@/lib/session';

export default async function HomePage() {
  const cookieStore = await cookies();
  const session = getVerifiedSession(cookieStore);

  if (!session) {
    redirect('/login');
  }

  return <HomeClient />;
}
