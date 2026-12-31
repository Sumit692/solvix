import { Suspense } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import RegisterClient from './register-client';
import { getVerifiedSession } from '@/lib/session';

export default async function RegisterPage() {
  const cookieStore = await cookies();
  const session = getVerifiedSession(cookieStore);

  if (session) {
    redirect('/home');
  }

  return (
    <Suspense fallback={null}>
      <RegisterClient />
    </Suspense>
  );
}
