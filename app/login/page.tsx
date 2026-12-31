import { Suspense } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import LoginClient from './login-client';
import { getVerifiedSession } from '@/lib/session';

export default async function LoginPage() {
  const cookieStore = await cookies();
  const session = getVerifiedSession(cookieStore);

  if (session) {
    redirect('/home');
  }

  return (
    <Suspense fallback={null}>
      <LoginClient />
    </Suspense>
  );
}
