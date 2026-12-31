import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { clearSessionCookie, OAUTH_STATE_COOKIE_NAME } from '@/lib/session';

export async function POST() {
  const cookieStore = await cookies();
  clearSessionCookie(cookieStore);
  cookieStore.delete(OAUTH_STATE_COOKIE_NAME);
  return NextResponse.json({ success: true });
}

export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  clearSessionCookie(cookieStore);
  cookieStore.delete(OAUTH_STATE_COOKIE_NAME);
  const baseUrl = process.env.APP_BASE_URL || new URL(request.url).origin;
  return NextResponse.redirect(new URL('/', baseUrl));
}
