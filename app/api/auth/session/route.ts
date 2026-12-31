import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { clearSessionCookie, getVerifiedSession, SESSION_COOKIE_NAME } from '@/lib/session';

export async function GET() {
  const cookieStore = await cookies();
  const hasCookie = Boolean(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  const session = getVerifiedSession(cookieStore);

  if (!session) {
    if (hasCookie) {
      clearSessionCookie(cookieStore);
    }
    return NextResponse.json({ authenticated: false });
  }

  return NextResponse.json({
    authenticated: true,
    user: session.user,
  });
}
